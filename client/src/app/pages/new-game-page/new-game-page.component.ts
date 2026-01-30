import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { GameService } from '@app/services/game.service';
import { NavigationService } from "@app/services/navigation.service";
import { GameMapInfo } from '@common/interface/game-map.interface';

@Component({
    selector: 'app-game-creation',
    standalone: true,
    imports: [CommonModule, MatIconModule],
    templateUrl: './new-game-page.component.html',
    styleUrls: ['./new-game-page.component.scss'],
})
export class GameCreationComponent implements OnInit {
    hoveredGame: string | null = null;
    games: GameMapInfo[] = [];
    availableGames: Map<string, string> = new Map();

    constructor(
        private gameService: GameService,
        private navigationService: NavigationService,
    ) {}

    ngOnInit(): void {
        this.loadGames();
    }

    loadGames(): void {
        this.gameService.getAllGames().subscribe({
            next: (data) => {
                this.games = data.filter((game) => game.isVisible);
                this.gameService.fetchImages(this.games, this.availableGames);
            },
            error: (err) => {
                console.error('Il y a eu une erreur lors du chargement des jeux:', err);
            }
        });
    }

    goToHome(): void {
        this.navigationService.goHome();
    }

    createGame(): void {
        this.navigationService.goToCreatePlayer();
    }

    onGameHover(gameId: string): void {
        this.hoveredGame = gameId;
    }

    onGameLeave(): void {
        this.hoveredGame = null;
    }
}
