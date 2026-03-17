import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { NavBarComponent } from '@app/components/nav-bar/nav-bar.component';
import { NewGameCardComponent } from '@app/components/new-game-card/new-game-card.component';
import { NoGamesComponent } from '@app/components/no-games/no-games.component';
import { MAP_LOADING_ERROR_MESSAGE } from '@app/constants/messages';
import { GameMapService } from '@app/services/game-map/game-map.service';
import { AvailableGamesService } from '@app/services/available-games/available-games.service';
import { NavigationService } from '@app/services/navigation/navigation.service';
import { PopupMessageService } from '@app/services/popup-message/popup-message.service';
import { GameInfo } from '@common/interface/game.interface';

@Component({
    selector: 'app-join-page',
    imports: [MatIconModule, NewGameCardComponent, NoGamesComponent, NavBarComponent],
    templateUrl: './join-page.component.html',
    styleUrl: './join-page.component.scss',
})
export class JoinPageComponent implements OnInit {
    private availableGamesService = inject(AvailableGamesService);
    private gameMapService = inject(GameMapService);
    private navigationService = inject(NavigationService);
    private destroyRef = inject(DestroyRef);
    private popupMessageService = inject(PopupMessageService);

    protected hoveredGame: string | null = null;
    protected games: GameInfo[] = [];
    protected availableGames: Map<string, string> = new Map();

    ngOnInit(): void {
        this.loadGames();
        const onAvailableGamesUpdated$ = this.availableGamesService.onAvailableGamesUpdated$;
        onAvailableGamesUpdated$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
            this.loadGames();
        });
    }

    private loadGames(): void {
        this.availableGamesService.getAvailableGames().subscribe({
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
        return !game.isStarted && game.players.length < game.maxPlayers;
    }

    private fetchGameImages(games: GameInfo[]): void {
        for (const game of games) {
            this.gameMapService.getGameMapPreview(game.gameMap.id).subscribe({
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
