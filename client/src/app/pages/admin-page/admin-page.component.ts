import { CommonModule } from '@angular/common';
import { HttpStatusCode } from '@angular/common/http';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { NavigationService } from '@app/services/navigation.service';
import { GameService } from '@app/services/game.service';
import { SocketService } from '@app/services/socket.service';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { GameMapInfo } from '@common/interface/game-map.interface';
import { HomeButtonComponent } from '@app/components/home-button/home-button.component';
import { AdminGameCardComponent } from '@app/components/admin-game-card/admin-game-card.component';
import { GameModalComponent } from '@app/components/game-modal/game-modal.component';
import { Subject } from 'rxjs';
import { takeUntil } from 'rxjs/operators';

@Component({
    selector: 'app-admin-page',
    templateUrl: './admin-page.component.html',
    styleUrls: ['./admin-page.component.scss'],
    standalone: true,
    imports: [CommonModule, HomeButtonComponent, AdminGameCardComponent, GameModalComponent],
})
export class AdminPageComponent implements OnInit, OnDestroy {
    games: GameMapInfo[] = [];
    gameImages: Record<string, string> = {};
    pendingDeleteId: string = '';

    showCreateModal = false;
    selectedType: GameType = GameType.Classic;
    selectedSize: MapSize = MapSize.Size10X10;

    gameType = GameType;
    mapSize = MapSize;
    private destroy$ = new Subject<void>();

    constructor(
        private navigationService: NavigationService,
        private gameService: GameService,
        private socketService: SocketService,
    ) {}

    ngOnInit(): void {
        this.loadGames();

        this.socketService.onReloadRequested$.pipe(takeUntil(this.destroy$)).subscribe(() => {
            this.gameService.getAllGames().subscribe({
                next: (newData: GameMapInfo[]) => {
                    this.handleAlreadyDeletedMap(newData);
                    this.games = newData || [];
                    this.fetchImages();
                },
            });
        });
    }

    private handleAlreadyDeletedMap(newData: GameMapInfo[]): void {
        if (!this.pendingDeleteId) return;

        const exists = newData.some((game) => game.id === this.pendingDeleteId);
        if (exists) return;

        alert('Le jeu que vous vouliez supprimer a été supprimé par un autre utilisateur.');
        this.pendingDeleteId = '';
    }

    ngOnDestroy(): void {
        this.destroy$.next();
        this.destroy$.complete();
    }

    loadGames(): void {
        this.gameService.getAllGames().subscribe({
            next: (data: GameMapInfo[]) => {
                this.games = data || [];
                this.fetchImages();
            },
        });
    }

    fetchImages(): void {
        this.gameImages = {};
        if (this.games.length === 0) return;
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
                if (err.status === HttpStatusCode.NotFound) {
                    alert('Ce jeu a déjà été supprimé par un autre utilisateur.');
                }
                this.loadGames();
            },
        });
    }

    editGame(id: string): void {
        this.navigationService.goToEdit(id);
    }

    toggleVisibility(game: GameMapInfo): void {
        const newVisibility = !game.isVisible;
        this.gameService.updateVisibility(game.id, newVisibility).subscribe();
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
        this.navigationService.goToCreate(this.selectedType, this.selectedSize);
        this.closeCreateModal();
    }

    goToHome(): void {
        this.navigationService.goHome();
    }
}
