import { AsyncPipe } from '@angular/common';
import { Component, computed, DestroyRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { ChatComponent } from '@app/components/lobby-page/chat/chat.component';
import { PlayerAvatarComponent } from '@app/components/lobby-page/player-avatar/player-avatar.component';
import { NavBarComponent } from '@app/components/nav-bar/nav-bar.component';
import { DEFAULT_LOBBY_ID } from '@app/constants/app.constants';
import { LOBBY_NOT_FOUND_MESSAGE, PLAYER_KICKED_MESSAGE } from '@app/constants/lobby-page.constants';
import { NavBarButton } from '@app/interfaces/nav-bar-button.interface';
import { ChatService } from '@app/services/chat/chat.service';
import { GameService } from '@app/services/game/game.service';
import { LobbyService } from '@app/services/lobby/lobby.service';
import { NavigationService } from '@app/services/navigation/navigation.service';
import { PlayerService } from '@app/services/player/player.service';
import { PopupMessageService } from '@app/services/popup-message/popup-message.service';
import { SessionLeaveService } from '@app/services/session-leave/session-leave.service';
import { GAME_ID } from '@app/tokens';
import { GameInfo } from '@common/interface/game.interface';
import { Observable } from 'rxjs';

@Component({
    selector: 'app-lobby-page',
    templateUrl: './lobby-page.component.html',
    styleUrls: ['./lobby-page.component.scss'],
    imports: [NavBarComponent, PlayerAvatarComponent, ChatComponent, AsyncPipe],
    providers: [
        {
            provide: GAME_ID,
            useFactory: (route: ActivatedRoute) => route.snapshot.queryParamMap.get('gameId') ?? DEFAULT_LOBBY_ID,
            deps: [ActivatedRoute],
        },
        ChatService,
    ],
})
export class LobbyPageComponent implements OnInit {
    private readonly destroyRef = inject(DestroyRef);
    private readonly gameService = inject(GameService);
    private readonly lobbyService = inject(LobbyService);
    private readonly navigationService = inject(NavigationService);
    private readonly playerService = inject(PlayerService);
    private readonly popupMessageService = inject(PopupMessageService);
    private readonly sessionLeaveService: SessionLeaveService = inject(SessionLeaveService);

    protected readonly homeButtonOverride: NavBarButton = {
        icon: 'home',
        action: () => this.sessionLeaveService.leaveToHome(),
    };

    protected readonly lobby$: Observable<GameInfo | null> = this.lobbyService.lobby$;

    private readonly lobby = toSignal(this.lobby$);

    protected readonly navbarButtons = computed(() => {
        const lobby = this.lobby();
        if (!lobby || !this.playerService.isHost()) {
            return [];
        }

        return [
            {
                icon: 'play_arrow',
                label: 'Démarrer',
                disabled: lobby.players.length < 2 || lobby.isStarted,
                action: () => this.startGame(lobby.id),
            },
        ];
    });

    public ngOnInit(): void {
        if (!this.playerService.getPlayer() || !this.lobbyService.getLobbyId()) {
            this.navigationService.goToJoinGame();
            return;
        }

        this.gameService.onGameStateChanged$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(({ game }) => {
            const currentPlayerId = this.playerService.getPlayer()?.id;
            if (currentPlayerId && !game.players.some((player) => player.id === currentPlayerId)) {
                this.sessionLeaveService.leaveToHome(PLAYER_KICKED_MESSAGE);
                return;
            }
            this.lobbyService.updateLobby(game);
        });

        this.gameService.onLobbyNotification$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(({ message }) => {
            this.popupMessageService.showPopup(message);
        });

        this.gameService.onClosedGame$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(({ reason }) => {
            this.sessionLeaveService.leaveToHome(reason);
        });

        this.gameService.onGameStarted$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
            const lobbyId = this.lobbyService.getLobbyId();
            if (!lobbyId) {
                this.popupMessageService.showPopup(LOBBY_NOT_FOUND_MESSAGE);
                this.sessionLeaveService.leaveToHome();
                return;
            }

            this.navigationService.goToGame(lobbyId);
        });
    }

    protected startGame(gameId: string): void {
        this.gameService.startGame({ gameId });
    }
}
