import { AsyncPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { PlayerAvatarComponent } from '@app/components/lobby-page/player-avatar/player-avatar.component';
import { StandaloneChatComponent } from '@app/components/lobby-page/standalone-chat/standalone-chat.component';
import { VirtualPlayerModalComponent } from '@app/components/lobby-page/virtual-player-modal/virtual-player-modal.component';
import { NavBarComponent } from '@app/components/nav-bar/nav-bar.component';
import {
    ADD_VIRTUAL_PLAYER_BUTTON_LABEL,
    ADD_VIRTUAL_PLAYER_FALLBACK_ERROR_MESSAGE,
    buildLobbyErrorMessage,
    buildLobbyMessage,
    LOBBY_NOT_FOUND_MESSAGE,
    PLAYER_KICKED_MESSAGE,
    START_DISABLED_CTF_ODD_PLAYERS_MESSAGE,
    START_DISABLED_TOO_FEW_PLAYERS_MESSAGE,
    START_GAME_BUTTON_LABEL,
} from '@app/constants/lobby-page.constants';
import { NavBarButton } from '@app/interfaces/nav-bar-button.interface';
import { ChatService } from '@app/services/chat/chat.service';
import { GameService } from '@app/services/game/game.service';
import { LobbyService } from '@app/services/lobby/lobby.service';
import { NavigationService } from '@app/services/navigation/navigation.service';
import { NotificationService } from '@app/services/notification/notification.service';
import { PlayerService } from '@app/services/player/player.service';
import { SessionLeaveService } from '@app/services/session-leave/session-leave.service';
import { GameType } from '@common/enum/game-type.enum';
import { VirtualPlayerType } from '@common/enum/virtual-player-type.enum';
import { GameInfo } from '@common/interface/game.interface';
import { Observable } from 'rxjs';

@Component({
    selector: 'app-lobby-page',
    templateUrl: './lobby-page.component.html',
    styleUrls: ['./lobby-page.component.scss'],
    imports: [NavBarComponent, PlayerAvatarComponent, StandaloneChatComponent, AsyncPipe, VirtualPlayerModalComponent],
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

        const shouldDisableVirtualPlayerAdd = lobby.players.length >= lobby.maxPlayers || lobby.isStarted;

        return [
            {
                id: 0,
                icon: 'robot_2',
                label: ADD_VIRTUAL_PLAYER_BUTTON_LABEL,
                disabled: shouldDisableVirtualPlayerAdd,
                action: () => this.showVirtualPlayerModal.set(true),
            },
            {
                id: 1,
                icon: 'play_arrow',
                label: START_GAME_BUTTON_LABEL,
                disabled: this.isStartDisabled(lobby),
                disabledTooltip: this.getStartDisabledTooltip(lobby),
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

    protected getStartDisabledTooltip(lobby: GameInfo): string | undefined {
        if (lobby.players.length < 2) {
            return START_DISABLED_TOO_FEW_PLAYERS_MESSAGE;
        }

        const isCtf = lobby.gameMap.gameType === GameType.Ctf;
        const hasOddPlayers = lobby.players.length % 2 !== 0;
        if (isCtf && hasOddPlayers) {
            return START_DISABLED_CTF_ODD_PLAYERS_MESSAGE;
        }
        return undefined;
    }

    protected readonly showVirtualPlayerModal = signal(false);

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

    protected addVirtualPlayer(virtualPlayerType: VirtualPlayerType): void {
        this.showVirtualPlayerModal.set(false);

        const lobby = this.lobby();
        if (!lobby || !this.playerService.isHost()) return;

        this.gameService
            .addVirtualPlayerToGame(lobby.id, { virtualPlayerType })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                error: (error: HttpErrorResponse) => this.handleAddVirtualPlayerError(error),
            });
    }

    private handleAddVirtualPlayerError(error: HttpErrorResponse): void {
        const backendMessage = typeof error.error?.message === 'string' ? error.error.message : undefined;
        this.notificationService.show(buildLobbyErrorMessage(backendMessage ?? ADD_VIRTUAL_PLAYER_FALLBACK_ERROR_MESSAGE));
    }
}
