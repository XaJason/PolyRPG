import { ChangeDetectionStrategy, Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { NavBarComponent } from '@app/components/nav-bar/nav-bar.component';
import { NewGameCardComponent } from '@app/components/new-game-card/new-game-card.component';
import { NoGamesComponent } from '@app/components/no-games/no-games.component';
import { MAP_LOADING_ERROR_MESSAGE } from '@app/constants/messages.constants';
import { GamesService } from '@app/services/games/games.service';
import { NavigationService } from '@app/services/navigation/navigation.service';
import { NotificationService } from '@app/services/notification/notification.service';
import { GameInfo } from '@common/interface/game.interface';
import { environment } from '@env/environment';

@Component({
    selector: 'app-join-page',
    imports: [MatIconModule, NewGameCardComponent, NoGamesComponent, NavBarComponent],
    templateUrl: './join-page.component.html',
    styleUrl: './join-page.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class JoinPageComponent implements OnInit {
    private gamesService = inject(GamesService);
    private navigationService = inject(NavigationService);
    private destroyRef = inject(DestroyRef);
    private notificationService = inject(NotificationService);

    protected readonly hoveredGame = signal<string | null>(null);
    protected readonly games = signal<GameInfo[]>([]);

    ngOnInit(): void {
        this.loadGames();
        const onAvailableGamesUpdated$ = this.gamesService.onAvailableGamesUpdated$;
        onAvailableGamesUpdated$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
            this.loadGames();
        });
    }

    private loadGames(): void {
        this.gamesService.getAllGames().subscribe({
            next: (data) => {
                if (!data) {
                    this.games.set([]);
                } else {
                    this.games.set(data.filter((game) => this.isJoinableGame(game)));
                }
            },
            error: () => {
                this.games.set([]);
                this.notificationService.show(MAP_LOADING_ERROR_MESSAGE);
                this.navigationService.goHome();
            },
        });
    }

    protected joinGame(gameId: string): void {
        this.navigationService.goToPlayerPage({ gameId });
    }

    protected getImageUrl(game: GameInfo): string {
        const url = game.gameMap.previewUrl;
        if (!url) return '';
        if (url.startsWith('http')) return url;
        return `${environment.socketUrl}${url}`;
    }

    private isJoinableGame(game: GameInfo): boolean {
        return !game.isStarted && game.players.length < game.maxPlayers;
    }

    protected onGameHover(gameId: string): void {
        this.hoveredGame.set(gameId);
    }

    protected onGameLeave(): void {
        this.hoveredGame.set(null);
    }
}
