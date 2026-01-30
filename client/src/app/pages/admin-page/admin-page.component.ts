import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { GameService } from '@app/services/game.service';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { GameMapInfo } from '@common/interface/game-map.interface';
import { NavigationService} from "@app/services/navigation.service";

@Component({
    selector: 'app-admin-page',
    templateUrl: './admin-page.component.html',
    styleUrls: ['./admin-page.component.scss'],
    standalone: true,
    imports: [CommonModule],
})
export class AdminPageComponent implements OnInit {
    games: GameMapInfo[] = [];
    gameImages: Map<string, string> = new Map();
    pendingDeleteIds: Set<string> = new Set();

    showCreateModal = false;
    selectedType: GameType = GameType.CLASSIC;
    selectedSize: MapSize = MapSize.SIZE_10X10;

    gameType = GameType;
    mapSize = MapSize;

    constructor(
        private gameService: GameService,
        private navigationService: NavigationService,
    ) {}

    ngOnInit(): void {
        this.loadGames();
    }

    loadGames(): void {
        this.gameService.getAllGames().subscribe({
            next: (data: GameMapInfo[]) => {
                this.games = data;
                this.gameService.fetchImages(this.games, this.gameImages);
            },
            error: (err) => {
                console.error('Il y a eu une erreur lors du chargement des jeux:', err);
            },
        });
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
        this.navigationService.goToCreate(this.selectedType, this.selectedSize);
        this.closeCreateModal();
    }
    editGame(id: string): void {
        this.navigationService.goToEdit(id);
    }

    goToHome(): void {
        this.navigationService.goHome();
    }
}
