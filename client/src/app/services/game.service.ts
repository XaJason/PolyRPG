import { HttpClient } from '@angular/common/http';
import { Injectable, OnDestroy, inject } from '@angular/core';
import { GAME_ID } from '@app/tokens';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { CreateGameResponse } from '@common/interface/create-game-response.interface';
import { CreateGameRequest, GameInfo } from '@common/interface/game.interface';
import { Player, PlayerInfo } from '@common/interface/player.interface';
import {
    ClosedGameRoomPayload,
    GameStateChangedPayload,
    PlayerDisconnectedPayload,
    PlayerJoinedPayload,
    PlayerKickPayload,
    GetPossibleMovesPayload,
    GetTileInfoPayload,
    PlayerActionPayload,
    StartGamePayload,
    EndTurnPayload,
} from '@common/interface/socket-emit-payloads.interface';
import { environment } from '@env/environment';
import { Observable, Subject, Subscription } from 'rxjs';
import { SocketService } from './socket.service';

@Injectable({
    providedIn: 'root',
})
export class GameService implements OnDestroy {
    private http = inject(HttpClient);
    private socketService = inject(SocketService);
    private gameId = inject(GAME_ID);
    private readonly apiUrl = `${environment.serverUrl}/game`;
    private subscriptions = new Subscription();

    readonly onPlayerJoined$ = new Subject<PlayerJoinedPayload>();
    readonly onPlayerDisconnected$ = new Subject<PlayerDisconnectedPayload>();
    readonly onClosedGame$ = new Subject<ClosedGameRoomPayload>();
    readonly onGameStateChanged$ = new Subject<GameStateChangedPayload>();

    readonly onMovesReceived$ = new Subject<GetPossibleMovesPayload>();
    readonly onTileInfoReceived$ = new Subject<GetTileInfoPayload>();
    constructor() {
        this.subscriptions.add(this.socketService.joinOnConnect(SocketEvents.JoinGameLobbyRoom, { gameId: this.gameId }));
        this.setupSubscriptions();
    }

    private setupSubscriptions(): void {
        this.socketService.subscribe(SocketEvents.PlayerJoined, this.onPlayerJoined$);
        this.socketService.subscribe(SocketEvents.PlayerDisconnected, this.onPlayerDisconnected$);
        this.socketService.subscribe(SocketEvents.ClosedGameRoom, this.onClosedGame$);
        this.socketService.subscribe(SocketEvents.GameStateChanged, this.onGameStateChanged$);

        this.socketService.subscribe(SocketEvents.MovesReceived, this.onMovesReceived$);
        this.socketService.subscribe(SocketEvents.TileInfoReceived, this.onTileInfoReceived$);
    }

    kickPlayer(payload: PlayerKickPayload): void {
        this.socketService.emit(SocketEvents.PlayerKick, payload);
    }

    getMoves(payload: GetPossibleMovesPayload): void {
        this.socketService.emit(SocketEvents.GetMoves, payload);
    }

    getTileInfo(payload: GetTileInfoPayload): void {
        this.socketService.emit(SocketEvents.GetTileInfo, payload);
    }

    playerAttack(payload: PlayerActionPayload): void {
        this.socketService.emit(SocketEvents.PlayerAttack, payload);
    }

    playerMove(payload: PlayerActionPayload): void {
        this.socketService.emit(SocketEvents.PlayerMove, payload);
    }

    startGame(payload: StartGamePayload): void {
        this.socketService.emit(SocketEvents.StartGame, payload);
    }

    endTurn(payload: EndTurnPayload): void {
        this.socketService.emit(SocketEvents.EndTurn, payload);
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
