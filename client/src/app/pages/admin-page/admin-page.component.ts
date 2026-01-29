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
    selectedType: string = GameType.CLASSIC;
    selectedSize: string = MapSize.SIZE_10X10;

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

    selectType(type: string): void {
        this.selectedType = type;
    }
    selectSize(size: string): void {
        this.selectedSize = size;
    }

    confirmCreate(): void {
        const now = new Date();
        const timestamp = now.toLocaleString('fr-CA', {
            day: 'numeric',
            month: 'numeric',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
        const payload = {
            gameType: this.selectedType,
            mapSize: this.selectedSize,
            name: `Nouveau niveau - ${timestamp}`,
            description: 'Inserez une description ici',
            isVisible: false,
        };
        this.gameService.createGame(payload).subscribe({
            next: (res) => {
                this.closeCreateModal();
                this.router.navigate(['/edit', res.id]);
            },
        });
    }

    goToHome(): void {
        this.router.navigate(['/home']);
    }
}
