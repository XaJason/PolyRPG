import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { NavBarComponent } from '@app/components/nav-bar/nav-bar.component';
import { NewGameCardComponent } from '@app/components/new-game-card/new-game-card.component';
import { NoGamesComponent } from '@app/components/no-games/no-games.component';
import { GameMapService } from '@app/services/game-map.service';
import { NavigationService } from '@app/services/navigation.service';
import { PopupMessageService } from '@app/services/popup-message.service';
import { SocketService } from '@app/services/socket.service';
import { GameMapInfo } from '@common/interface/game-map.interface';

const MAP_LOADING_ERROR_MESSAGE = 'Impossible de charger les niveaux. Veuillez réessayer plus tard.';

@Component({
    selector: 'app-new-game-page',
    imports: [MatIconModule, NewGameCardComponent, NoGamesComponent, NavBarComponent],
    templateUrl: './new-game-page.component.html',
    styleUrl: './new-game-page.component.scss',
})
export class NewGamePageComponent implements OnInit {
    private gameService = inject(GameMapService);
    private navigationService = inject(NavigationService);
    private socketService = inject(SocketService);
    private destroyRef = inject(DestroyRef);
    private popupMessageService = inject(PopupMessageService);

    protected hoveredGame: string | null = null;
    protected games: GameMapInfo[] = [];
    protected availableGames: Map<string, string> = new Map();

    ngOnInit(): void {
        this.loadGames();
        this.socketService.onReloadRequested$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
            this.loadGames();
        });
    }

    private loadGames(): void {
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
                this.popupMessageService.showPopup(MAP_LOADING_ERROR_MESSAGE);
                this.navigationService.goHome();
            },
        });
    }

    protected createGame(): void {
        if (this.hoveredGame) {
            this.navigationService.goToPlayerPage({ mapId: this.hoveredGame });
        }
    }

    protected onGameHover(gameId: string): void {
        this.hoveredGame = gameId;
    }

    protected onGameLeave(): void {
        this.hoveredGame = null;
    }
}
