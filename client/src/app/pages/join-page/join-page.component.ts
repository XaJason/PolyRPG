import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { NavBarComponent } from '@app/components/nav-bar/nav-bar.component';
import { NewGameCardComponent } from '@app/components/new-game-card/new-game-card.component';
import { NoGamesComponent } from '@app/components/no-games/no-games.component';
import { GameMapService } from '@app/services/game-map.service';
import { GameService } from '@app/services/game.service';
import { NavigationService } from '@app/services/navigation.service';
import { PopupMessageService } from '@app/services/popup-message.service';
import { SocketService } from '@app/services/socket.service';
import { GameInfo } from '@common/interface/game.interface';

const MAP_LOADING_ERROR_MESSAGE = 'Impossible de charger les niveaux. Veuillez réessayer plus tard.';

@Component({
    selector: 'app-join-page',
    imports: [MatIconModule, NewGameCardComponent, NoGamesComponent, NavBarComponent],
    templateUrl: './join-page.component.html',
    styleUrl: './join-page.component.scss',
})
export class JoinPageComponent implements OnInit {
    private gameSessionService = inject(GameService);
    private gameService = inject(GameMapService);
    private navigationService = inject(NavigationService);
    private socketService = inject(SocketService);
    private destroyRef = inject(DestroyRef);
    private popupMessageService = inject(PopupMessageService);

    protected hoveredGame: string | null = null;
    protected games: GameInfo[] = [];
    protected availableGames: Map<string, string> = new Map();

    ngOnInit(): void {
        this.loadGames();
        this.socketService.onReloadRequested$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
            this.loadGames();
        });
    }

    private loadGames(): void {
        this.gameSessionService.getAllGames().subscribe({
            next: (data) => {
                if (!data) {
                    this.games = [];
                    this.availableGames.clear();
                    return;
                }
                this.games = data.filter((game) => this.isJoinableGame(game));
                this.availableGames.clear();
                this.fetchGameImages(this.games);
            },
            error: () => {
                this.games = [];
                this.popupMessageService.showPopup(MAP_LOADING_ERROR_MESSAGE);
                this.navigationService.goHome();
            },
        });
    }

    protected joinGame(gameId: string): void {
        this.navigationService.goToPlayerPage({ gameId });
    }

    protected getImageUrl(game: GameInfo): string {
        return this.availableGames.get(game.id) || '';
    }

    private isJoinableGame(game: GameInfo): boolean {
        return !game.isStarted && game.players.length < game.maxPlayers && game.gameMap.isVisible;
    }

    private fetchGameImages(games: GameInfo[]): void {
        for (const game of games) {
            this.gameService.getGameMapPreview(game.gameMap.id).subscribe({
                next: (imageData) => {
                    if (imageData.previewImage) {
                        this.availableGames.set(game.id, imageData.previewImage);
                    }
                },
                error: () => {
                    this.availableGames.set(game.id, '');
                },
            });
        }
    }

    protected onGameHover(gameId: string): void {
        this.hoveredGame = gameId;
    }

    protected onGameLeave(): void {
        this.hoveredGame = null;
    }
}
