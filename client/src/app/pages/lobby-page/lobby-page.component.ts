import { AsyncPipe } from '@angular/common';
import { Component, computed, DestroyRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { PlayerAvatarComponent } from '@app/components/lobby-page/player-avatar/player-avatar.component';
import { StandaloneChatComponent } from '@app/components/lobby-page/standalone-chat/standalone-chat.component';
import { NavBarComponent } from '@app/components/nav-bar/nav-bar.component';
import { buildLobbyMessage, LOBBY_NOT_FOUND_MESSAGE, PLAYER_KICKED_MESSAGE } from '@app/constants/lobby-page.constants';
import { NavBarButton } from '@app/interfaces/nav-bar-button.interface';
import { ChatService } from '@app/services/chat/chat.service';
import { GameService } from '@app/services/game/game.service';
import { LobbyService } from '@app/services/lobby/lobby.service';
import { NavigationService } from '@app/services/navigation/navigation.service';
import { NotificationService } from '@app/services/notification/notification.service';
import { PlayerService } from '@app/services/player/player.service';
import { SessionLeaveService } from '@app/services/session-leave/session-leave.service';
import { GameType } from '@common/enum/game-type.enum';
import { GameInfo } from '@common/interface/game.interface';
import { Observable } from 'rxjs';

@Component({
    selector: 'app-lobby-page',
    templateUrl: './lobby-page.component.html',
    styleUrls: ['./lobby-page.component.scss'],
    imports: [NavBarComponent, PlayerAvatarComponent, StandaloneChatComponent, AsyncPipe],
    providers: [SessionLeaveService],
})
export class LobbyPageComponent implements OnInit {
    private readonly destroyRef = inject(DestroyRef);
    private readonly chatService = inject(ChatService);
    private readonly gameService = inject(GameService);
    private readonly lobbyService = inject(LobbyService);
    private readonly navigationService = inject(NavigationService);
    private readonly playerService = inject(PlayerService);
    private readonly notificationService = inject(NotificationService);
    private readonly sessionLeaveService: SessionLeaveService = inject(SessionLeaveService);

    protected readonly homeButtonOverride: NavBarButton = {
        id: 0,
        icon: 'door_open',
        action: () => this.sessionLeaveService.leaveToHome(),
    };

    protected readonly lobby$: Observable<GameInfo | null> = this.lobbyService.lobby$;

    private readonly lobby = toSignal(this.lobby$);

    protected readonly navbarButtons = computed<NavBarButton[]>(() => {
        const lobby = this.lobby();
        if (!lobby || !this.playerService.isHost()) {
            return [];
        }

        return [
            {
                id: 0,
                icon: 'play_arrow',
                label: 'Démarrer',
                disabled: this.isStartDisabled(lobby),
                action: () => this.startGame(lobby.id),
            },
        ];
    });

    protected isStartDisabled(lobby: GameInfo): boolean {
        if (lobby.isStarted || lobby.players.length < 2) {
            return true;
        }

        const isCtf = lobby.gameMap.gameType === GameType.Ctf;
        return isCtf && lobby.players.length % 2 !== 0;
    }

    ngOnInit(): void {
        const lobbyId = this.lobbyService.getLobbyId();
        if (!this.playerService.getPlayer() || !lobbyId) {
            return this.navigationService.goToJoinGame();
        }
        this.chatService.initialize(lobbyId);
        const onGameStateChanged$ = this.gameService.onGameStateChanged$;
        onGameStateChanged$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(({ game }) => {
            const currentPlayerId = this.playerService.getPlayer()?.id;
            if (currentPlayerId && !game.players.some((player) => player.id === currentPlayerId)) {
                this.sessionLeaveService.leaveToHome(PLAYER_KICKED_MESSAGE);
                return;
            }
            this.lobbyService.updateLobby(game);
        });
        const onLobbyNotification$ = this.gameService.onLobbyNotification$;
        onLobbyNotification$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(({ message }) => {
            this.notificationService.show(buildLobbyMessage(message));
        });
        const onClosedGame$ = this.gameService.onClosedGame$;
        onClosedGame$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(({ reason }) => {
            this.sessionLeaveService.leaveToHome(buildLobbyMessage(reason));
        });
        const onGameStarted$ = this.gameService.onGameStarted$;
        onGameStarted$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.handleGameStarted(lobbyId));
    }

    private handleGameStarted(lobbyId: string | null): void {
        if (!lobbyId) {
            this.notificationService.show(LOBBY_NOT_FOUND_MESSAGE);
            this.sessionLeaveService.leaveToHome();
            return;
        }

        this.navigationService.goToGame(lobbyId);
    }

    protected startGame(gameId: string): void {
        this.gameService.startGame({ gameId });
    }
}
