import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { HomeButtonComponent } from '@app/components/home-button/home-button.component';
import { NewGameCardComponent } from '@app/components/new-game-card/new-game-card.component';
import { NoGamesComponent } from '@app/components/no-games/no-games.component';
import { GameMapService } from '@app/services/game-map.service';
import { NavigationService } from '@app/services/navigation.service';
import { SocketService } from '@app/services/socket.service';
import { GameMapInfo } from '@common/interface/game-map.interface';

@Component({
    selector: 'app-game-creation',
    imports: [CommonModule, MatIconModule, NewGameCardComponent, HomeButtonComponent, NoGamesComponent],
    templateUrl: './new-game-page.component.html',
    styleUrls: ['./new-game-page.component.scss'],
})
export class GameCreationComponent implements OnInit {
    private gameService = inject(GameMapService);
    private navigationService = inject(NavigationService);
    private socketService = inject(SocketService);
    private destroyRef = inject(DestroyRef);

    hoveredGame: string | null = null;
    games: GameMapInfo[] = [];
    availableGames: Map<string, string> = new Map();
    loadError: string | null = null;

    ngOnInit(): void {
        this.loadGames();
        this.socketService.onReloadRequested$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
            this.loadGames();
        });
    }

    loadGames(): void {
        this.loadError = null;
        this.gameService.getAllGameMaps().subscribe({
            next: (data) => {
                if (!data) {
                    this.games = [];
                    return;
                }
                this.games = data.filter((game) => game.isVisible);
                this.gameService.fetchImages(this.games, this.availableGames);
            },
            error: () => {
                this.games = [];
                this.loadError = 'Impossible de charger les parties. Veuillez réessayer plus tard.';
            },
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
