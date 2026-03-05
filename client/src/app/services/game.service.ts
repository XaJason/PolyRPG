import { Inject, Injectable, InjectionToken, OnDestroy, inject } from '@angular/core';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { Subject, Subscription } from 'rxjs';
import { SocketService } from './socket.service';
import {
    ClosedGameRoomPayload,
    GameStateChangedPayload,
    PlayerDisconnectedPayload,
    PlayerJoinedPayload,
    PlayerKickPayload,
} from '@common/interface/socket-emit-payloads.interface';

export const GAME_ID = new InjectionToken<string>('gameId');
@Injectable({
    providedIn: 'root',
})
export class GameService implements OnDestroy {
    private socketService = inject(SocketService);
    private subscriptions = new Subscription();

    readonly onPlayerJoined$ = new Subject<PlayerJoinedPayload>();
    readonly onPlayerDisconnected$ = new Subject<PlayerDisconnectedPayload>();
    readonly onClosedGame$ = new Subject<ClosedGameRoomPayload>();
    readonly onGameStateChanged$ = new Subject<GameStateChangedPayload>();

    constructor(@Inject(GAME_ID) gameId: string) {
        this.socketService.joinOnConnect(SocketEvents.JoinGameLobbyRoom, { gameId });
        this.setupSubscriptions();
    }

    private setupSubscriptions(): void {
        this.socketService.subscribe(SocketEvents.PlayerJoined, this.onPlayerJoined$);
        this.socketService.subscribe(SocketEvents.PlayerDisconnected, this.onPlayerDisconnected$);
        this.socketService.subscribe(SocketEvents.ClosedGameRoom, this.onClosedGame$);
        this.socketService.subscribe(SocketEvents.GameStateChanged, this.onGameStateChanged$);
    }

    kickPlayer(payload: PlayerKickPayload): void {
        this.socketService.emit(SocketEvents.PlayerKick, payload);
    }

    ngOnDestroy(): void {
        this.subscriptions.unsubscribe();
        this.socketService.unSubscribe(SocketEvents.AvailableGamesUpdated);
        this.socketService.unSubscribe(SocketEvents.PlayerJoined);
        this.socketService.unSubscribe(SocketEvents.PlayerDisconnected);
        this.socketService.unSubscribe(SocketEvents.ClosedGameRoom);
        this.socketService.unSubscribe(SocketEvents.GameStateChanged);
    }
}
