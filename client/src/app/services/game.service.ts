import { Injectable, OnDestroy, inject } from '@angular/core';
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
import { GAME_ID } from '@app/tokens';
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { CreateGameResponse } from '@common/interface/create-game-response.interface';
import { CreateGameRequest, GameInfo } from '@common/interface/game.interface';
import { Player, PlayerInfo } from '@common/interface/player.interface';
import { environment } from '@env/environment';
import { Observable } from 'rxjs';

@Injectable({
    providedIn: 'root',
})
export class GameService implements OnDestroy {
    private socketService = inject(SocketService);
    private gameId = inject(GAME_ID);
    private subscriptions = new Subscription();

    readonly onPlayerJoined$ = new Subject<PlayerJoinedPayload>();
    readonly onPlayerDisconnected$ = new Subject<PlayerDisconnectedPayload>();
    readonly onClosedGame$ = new Subject<ClosedGameRoomPayload>();
    readonly onGameStateChanged$ = new Subject<GameStateChangedPayload>();

    constructor() {
        this.subscriptions.add(this.socketService.joinOnConnect(SocketEvents.JoinGameLobbyRoom, { gameId: this.gameId }));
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
        this.socketService.unSubscribe(SocketEvents.PlayerJoined);
        this.socketService.unSubscribe(SocketEvents.PlayerDisconnected);
        this.socketService.unSubscribe(SocketEvents.ClosedGameRoom);
        this.socketService.unSubscribe(SocketEvents.GameStateChanged);
    }

    getGameById(gameId: string): Observable<GameInfo> {
        return this.http.get<GameInfo>(`${this.apiUrl}/${gameId}`);
    }

    createGame(playerInfo: PlayerInfo, gameMapId: string): Observable<CreateGameResponse> {
        const body: CreateGameRequest = {
            playerInfo,
            gameMapId,
        };
        return this.http.post<CreateGameResponse>(this.apiUrl, body);
    }

    deleteGame(gameId: string): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/${gameId}`);
    }

    addPlayerToGame(gameId: string, playerInfo: PlayerInfo): Observable<Player> {
        return this.http.post<Player>(`${this.apiUrl}/${gameId}/player`, playerInfo);
    }
}
