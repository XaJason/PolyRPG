import { HttpErrorResponse } from '@angular/common/http';
import { DestroyRef, inject, Injectable } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { buildLobbyMessage } from '@app/constants/lobby-page.constants';
import {
    PLAYER_CREATION_ERROR_MESSAGES,
    PLAYER_CREATION_FALLBACK_ERROR_MESSAGE,
    PLAYER_NOT_FOUND_MESSAGE,
} from '@app/constants/player-creation.constants';
import { NotificationData } from '@app/interfaces/notification.interface';
import { AvatarSelectionService } from '@app/services/avatar-selection/avatar-selection.service';
import { GameService } from '@app/services/game/game.service';
import { LobbyService } from '@app/services/lobby/lobby.service';
import { NavigationService } from '@app/services/navigation/navigation.service';
import { NotificationService } from '@app/services/notification/notification.service';
import { PlayerService } from '@app/services/player/player.service';
import { SessionLeaveService } from '@app/services/session-leave/session-leave.service';
import { SocketService } from '@app/services/socket/socket.service';
import { MIN_PLAYER_AVATAR_INDEX } from '@common/common.constants';
import { ErrorType } from '@common/enum/error-type.enum';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { GameInfo } from '@common/interface/game.interface';
import { Player, PlayerInfo } from '@common/interface/player.interface';
import { GameStateChangedPayload } from '@common/interface/socket-emit-payloads.interface';
import { Observable } from 'rxjs';
import { map, switchMap } from 'rxjs/operators';

@Injectable({
    providedIn: 'root',
})
export class PlayerCreationFlowService {
    private readonly avatarSelectionService = inject(AvatarSelectionService);
    private readonly gameService = inject(GameService);
    private readonly lobbyService = inject(LobbyService);
    private readonly navigationService = inject(NavigationService);
    private readonly playerService = inject(PlayerService);
    private readonly notificationService = inject(NotificationService);
    private readonly sessionLeaveService = inject(SessionLeaveService);
    private readonly socketService = inject(SocketService);

    initializeJoinerSession(
        gameId: string,
        destroyRef: DestroyRef,
        onTakenAvatarsUpdated: (avatars: number[]) => void,
        onGameStateChanged: (payload: GameStateChangedPayload) => void,
    ): void {
        this.avatarSelectionService.connect(gameId);

        this.avatarSelectionService.takenAvatars$.pipe(takeUntilDestroyed(destroyRef)).subscribe((avatars) => {
            onTakenAvatarsUpdated(avatars);
        });

        this.gameService.onClosedGame$.pipe(takeUntilDestroyed(destroyRef)).subscribe((payload) => {
            this.sessionLeaveService.leaveToHome(buildLobbyMessage(payload.reason));
        });

        this.gameService.onGameStateChanged$.pipe(takeUntilDestroyed(destroyRef)).subscribe((payload) => {
            onGameStateChanged(payload);
        });
    }

    syncAvatarSelection(previousAvatarIndex: number, nextAvatarIndex: number): void {
        if (previousAvatarIndex >= MIN_PLAYER_AVATAR_INDEX) {
            this.avatarSelectionService.releaseAvatar(previousAvatarIndex);
        }

        this.avatarSelectionService.takeAvatar(nextAvatarIndex);
    }

    cleanupJoinerSession(isJoiner: boolean, hasCreatedOrJoined: boolean, avatarIndex: number): void {
        if (isJoiner && !hasCreatedOrJoined && avatarIndex >= MIN_PLAYER_AVATAR_INDEX) {
            this.avatarSelectionService.releaseAvatar(avatarIndex);
        }

        this.avatarSelectionService.disconnect();
    }

    createGame(playerInfo: PlayerInfo, mapId: string): Observable<{ game: GameInfo; myId: string }> {
        return this.gameService.createGame(playerInfo, mapId).pipe(
            switchMap((response) => {
                const myId = response.player.id;
                const gameId = response.gameId;

                return this.gameService.getGameById(gameId).pipe(map((game) => ({ game, myId })));
            }),
        );
    }

    joinGame(gameId: string, playerInfo: PlayerInfo): Observable<{ game: GameInfo; myId: string }> {
        return this.gameService.addPlayerToGame(gameId, playerInfo).pipe(
            switchMap((newPlayer: Player) => {
                const myId = newPlayer.id;
                return this.gameService.getGameById(gameId).pipe(map((game) => ({ game, myId })));
            }),
        );
    }

    finalizeNavigation(game: GameInfo, myId: string): boolean {
        const me = game.players.find((player) => player.id === myId);
        const roomId = game.id;

        if (!me) {
            this.notificationService.show(PLAYER_NOT_FOUND_MESSAGE);
            this.navigationService.goHome();
            return false;
        }

        this.playerService.setPlayer(me);
        this.lobbyService.setLobby(game);
        this.socketService.join(SocketEvents.JoinGameRoom, {
            gameId: roomId,
            playerId: myId,
        });
        this.socketService.join(SocketEvents.JoinGameLobbyRoom, { gameId: roomId });
        this.navigationService.goToLobby(roomId);

        return true;
    }

    showPlayerCreationError(error: HttpErrorResponse): void {
        const errorType = error.error?.type as ErrorType;
        const message = PLAYER_CREATION_ERROR_MESSAGES[errorType] || PLAYER_CREATION_FALLBACK_ERROR_MESSAGE;
        this.notificationService.show(message);
    }

    leaveToHome(reason: NotificationData): void {
        this.sessionLeaveService.leaveToHome(reason);
    }
}
