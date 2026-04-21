import { ChangeDetectionStrategy, Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { NavBarComponent } from '@app/components/nav-bar/nav-bar.component';
import { NewGameCardComponent } from '@app/components/new-game-card/new-game-card.component';
import { NoGamesComponent } from '@app/components/no-games/no-games.component';
import { MAP_LOADING_ERROR_MESSAGE } from '@app/constants/messages.constants';
import { GameMapService } from '@app/services/game-map/game-map.service';
import { NavigationService } from '@app/services/navigation/navigation.service';
import { NotificationService } from '@app/services/notification/notification.service';
import { GameMapInfo } from '@common/interface/game-map.interface';

@Component({
    selector: 'app-new-game-page',
    imports: [MatIconModule, NewGameCardComponent, NoGamesComponent, NavBarComponent],
    templateUrl: './new-game-page.component.html',
    styleUrl: './new-game-page.component.scss',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NewGamePageComponent implements OnInit {
    private gameMapService = inject(GameMapService);
    private navigationService = inject(NavigationService);
    private destroyRef = inject(DestroyRef);
    private notificationService = inject(NotificationService);

    protected readonly hoveredGame = signal<string | null>(null);
    protected readonly games = signal<GameMapInfo[]>([]);

    ngOnInit(): void {
        this.loadGames();
        const gameMapUpdated$ = this.gameMapService.gameMapUpdated$;
        gameMapUpdated$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
            this.loadGames();
        });
    }

    private loadGames(): void {
        this.gameMapService.getAllGameMaps().subscribe({
            next: (data) => {
                if (!data) {
                    this.games.set([]);
                } else {
                    this.games.set(data.filter((game) => game.isVisible));
                }
            },
            error: () => {
                this.games.set([]);
                this.notificationService.show(MAP_LOADING_ERROR_MESSAGE);
                this.navigationService.goHome();
            },
        });
    }

    protected createGame(): void {
        const mapId = this.hoveredGame();
        if (mapId) {
            this.navigationService.goToPlayerPage({ mapId });
        }
    }

    protected onGameHover(gameId: string): void {
        this.hoveredGame.set(gameId);
    }

    protected onGameLeave(): void {
        this.hoveredGame.set(null);
    }
}
