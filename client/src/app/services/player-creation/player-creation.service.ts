import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import {
    GAME_STARTED_KICK_MESSAGE,
    PLAYER_CREATION_ERROR_MESSAGES,
    PLAYER_CREATION_FALLBACK_ERROR_MESSAGE,
    PLAYER_NOT_FOUND_MESSAGE,
} from '@app/constants/player-creation.constants';
import { GameService } from '@app/services/game/game.service';
import { LobbyService } from '@app/services/lobby/lobby.service';
import { NavigationService } from '@app/services/navigation/navigation.service';
import { PlayerService } from '@app/services/player/player.service';
import { PopupMessageService } from '@app/services/popup-message/popup-message.service';
import { SessionLeaveService } from '@app/services/session-leave/session-leave.service';
import { SocketService } from '@app/services/socket/socket.service';
import { ErrorType } from '@common/enum/error-type.enum';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { Game, GameInfo } from '@common/interface/game.interface';
import { Player, PlayerInfo } from '@common/interface/player.interface';
import { GameStateChangedPayload } from '@common/interface/socket-emit-payloads.interface';
import { map, Subscription, switchMap } from 'rxjs';

@Injectable({
    providedIn: 'root',
})
export class PlayerCreationService {
    private readonly gameService = inject(GameService);
    private readonly playerService = inject(PlayerService);
    private readonly lobbyService = inject(LobbyService);
    private readonly socketService = inject(SocketService);
    private readonly navigationService = inject(NavigationService);
    private readonly popupMessageService = inject(PopupMessageService);
    private readonly sessionLeaveService = inject(SessionLeaveService);

    private readonly isLockedSignal = signal(false);
    private readonly isJoiningSignal = signal(false);
    private readonly hasCreatedOrJoinedSignal = signal(false);
    private subscriptions = new Subscription();

    readonly isLocked = this.isLockedSignal.asReadonly();
    readonly isJoining = this.isJoiningSignal.asReadonly();
    readonly hasCreatedOrJoined = this.hasCreatedOrJoinedSignal.asReadonly();
    readonly showRetryJoinModal = computed(() => this.isJoining() && this.isLocked());

    initializeGameSubscriptions(): void {
        this.subscriptions.unsubscribe();
        this.subscriptions = new Subscription();

        this.subscriptions.add(this.gameService.onClosedGame$.subscribe((payload) => this.sessionLeaveService.leaveToHome(payload.reason)));
        this.subscriptions.add(this.gameService.onGameStateChanged$.subscribe((payload) => this.handleGameStateChange(payload)));
    }

    cleanup(): void {
        this.subscriptions.unsubscribe();
    }

    setJoining(value: boolean): void {
        this.isJoiningSignal.set(value);
    }

    createGame(playerInfo: PlayerInfo, mapId: string): void {
        this.gameService
            .createGame(playerInfo, mapId)
            .pipe(
                switchMap((response) => {
                    const myId = response.player.id;
                    const gameId = response.gameId;
                    return this.gameService.getGameById(gameId).pipe(map((game) => ({ game, myId })));
                }),
            )
            .subscribe({
                next: ({ game, myId }) => this.finalizeNavigation(game, game.id, myId),
                error: (error) => this.handleApiError(error),
            });
    }

    joinGame(gameId: string, playerInfo: PlayerInfo): void {
        this.gameService
            .addPlayerToGame(gameId, playerInfo)
            .pipe(
                switchMap((newPlayer: Player) => {
                    const myId = newPlayer.id;
                    return this.gameService.getGameById(gameId).pipe(map((game: GameInfo) => ({ game, myId })));
                }),
            )
            .subscribe({
                next: ({ game, myId }) => this.finalizeNavigation(game, game.id, myId),
                error: (error) => this.handleApiError(error),
            });
    }

    private handleGameStateChange(payload: GameStateChangedPayload): void {
        const game = payload.game;

        if (game.isStarted) {
            this.sessionLeaveService.leaveToHome(GAME_STARTED_KICK_MESSAGE);
            return;
        }

        if (this.hasCreatedOrJoined() || this.isJoining()) return;

        this.updateLockState(game);
    }

    private updateLockState(game: Game): void {
        const isNowLocked = game.players.length >= game.maxPlayers || game.isStarted;

        if (isNowLocked === this.isLocked()) return;

        this.isLockedSignal.set(isNowLocked);

        if (isNowLocked && this.isJoining()) {
            this.popupMessageService.showPopup(PLAYER_CREATION_ERROR_MESSAGES[ErrorType.Conflict]);
        }
    }

    private finalizeNavigation(game: GameInfo, gameId: string, myId: string): void {
        const me = game.players.find((player) => player.id === myId);

        if (me) {
            this.hasCreatedOrJoinedSignal.set(true);
            this.playerService.setPlayer(me);
            this.lobbyService.setLobby(game);
            this.socketService.join(SocketEvents.JoinGameRoom, {
                gameId,
                playerId: myId,
            });
            this.socketService.join(SocketEvents.JoinGameLobbyRoom, { gameId });
            this.navigationService.goToLobby(gameId);
            return;
        }

        this.popupMessageService.showPopup(PLAYER_NOT_FOUND_MESSAGE);
        this.navigationService.goHome();
    }

    private handleApiError(error: HttpErrorResponse): void {
        this.isJoiningSignal.set(false);
        const errorType = error.error?.type as ErrorType;
        const message = PLAYER_CREATION_ERROR_MESSAGES[errorType] || PLAYER_CREATION_FALLBACK_ERROR_MESSAGE;
        this.popupMessageService.showPopup(message);
    }
}
