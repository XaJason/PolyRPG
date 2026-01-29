import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { GameService } from '@app/services/game.service';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { GameMapInfo } from '@common/interface/game-map.interface';

@Component({
    selector: 'app-admin-page',
    templateUrl: './admin-page.component.html',
    styleUrls: ['./admin-page.component.scss'],
    standalone: true,
    imports: [CommonModule],
})
export class AdminPageComponent implements OnInit {
    games: GameMapInfo[] = [];
    gameImages: Record<string, string> = {};
    pendingDeleteIds: Set<string> = new Set();

    showCreateModal = false;
    selectedType: GameType = GameType.CLASSIC;
    selectedSize: MapSize = MapSize.SIZE_10X10;

    gameType = GameType;
    mapSize = MapSize;

    constructor(
        private router: Router,
        private gameService: GameService,
    ) {}

    ngOnInit(): void {
        this.loadGames();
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
        this.pendingDeleteIds.add(id);
    }

    cancelDelete(id: string): void {
        this.pendingDeleteIds.delete(id);
    }

    confirmDelete(id: string): void {
        this.gameService.deleteGame(id).subscribe(() => {
            this.games = this.games.filter((game) => game.id !== id);
            this.pendingDeleteIds.delete(id);
        });
    }

    editGame(id: string): void {
        this.router.navigate(['/editor'], {
            queryParams: {
                id,
            },
        });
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
        this.router.navigate(['/editor'], {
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
