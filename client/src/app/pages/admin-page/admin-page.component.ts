import { CommonModule } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { GameService } from '@app/services/game.service';
import { SocketService } from '@app/services/socket.service';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { GameMapInfo } from '@common/interface/game-map.interface';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

const HTTP_STATUS_NOT_FOUND = 404;

@Component({
    selector: 'app-admin-page',
    templateUrl: './admin-page.component.html',
    styleUrls: ['./admin-page.component.scss'],
    standalone: true,
    imports: [CommonModule],
})
export class AdminPageComponent implements OnInit, OnDestroy {
    games: GameMapInfo[] = [];
    gameImages: Record<string, string> = {};
    pendingDeleteId: string = '';

    showCreateModal = false;
    selectedType: GameType = GameType.CLASSIC;
    selectedSize: MapSize = MapSize.SIZE_10X10;

    gameType = GameType;
    mapSize = MapSize;
    private destroy$ = new Subject<void>();

    constructor(
        private router: Router,
        private gameService: GameService,
        private socketService: SocketService,
    ) {}

    ngOnInit(): void {
        this.loadGames();

        this.socketService.onReloadRequested$
            .pipe(takeUntil(this.destroy$))
            .subscribe(() => {
                const currentId = this.pendingDeleteId;

                this.gameService.getAllGames().subscribe({
                    next: (newData: GameMapInfo[]) => {
                        if (currentId) {
                            const exists = newData.some(game => game.id === currentId);
                            if (!exists) {
                                alert('Le jeu que vous vouliez supprimer a été supprimé par un autre utilisateur.');
                                this.pendingDeleteId = '';
                            }
                        }
                        this.games = newData;
                        this.fetchImages();
                    },
                });
            });
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    loadGames(): void {
        this.gameService.getAllGames().subscribe({
            next: (data: GameMapInfo[]) => {
                this.games = data;
                this.fetchImages();
            },
        });
    }

    fetchImages(): void {
        for (const game of this.games) {
            this.gameService.getMapPreview(game.id).subscribe({
                next: (imageData) => {
                    if (imageData && imageData.previewImage) {
                        this.gameImages[game.id] = imageData.previewImage;
                    }
                },
            });
        }
    }

    requestDelete(id: string): void {
        this.pendingDeleteId = id;
    }

    cancelDelete(): void {
        this.pendingDeleteId = '';
    }

    confirmDelete(id: string): void {
        this.pendingDeleteId = '';

        this.gameService.deleteGame(id).subscribe({
            error: (err) => {
                if (err.status === HTTP_STATUS_NOT_FOUND) {
                    alert('Ce jeu a déjà été supprimé par un autre utilisateur.');
                }
                this.loadGames();
            },
        });
    }

    editGame(id: string): void {
        this.router.navigate(['/edit', id]);
    }

    toggleVisibility(game: GameMapInfo): void {
        const newVisibility = !game.isVisible;
        this.gameService.updateVisibility(game.id, newVisibility).subscribe(() => {
            game.isVisible = newVisibility;
        });
    }

    openCreateModal(): void {
        this.showCreateModal = true;
    }
    closeCreateModal(): void {
        this.showCreateModal = false;
    }

    selectType(type: GameType): void {
        this.selectedType = type;
    }
    selectSize(size: MapSize): void {
        this.selectedSize = size;
    }

    confirmCreate(): void {
        this.router.navigate(['/edit'], {
            queryParams: {
                gameType: this.selectedType,
                mapSize: this.selectedSize,
            },
        });

        this.closeCreateModal();
    }

    goToHome(): void {
        this.router.navigate(['/home']);
    }
}
