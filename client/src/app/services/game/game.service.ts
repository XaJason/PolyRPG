import { HttpClient } from '@angular/common/http';
import { Injectable, OnDestroy, inject } from '@angular/core';
import { SocketService } from '@app/services/socket/socket.service';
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
    StartGamePayload,
    PlayerMovePayload,
    PlayerAttackPayload,
    EndTurnPayload,
    GiveUpPayload,
    GetMovesPayload,
    GetTileInfoPayload,
    ToggleDebugPayload,
} from '@common/interface/socket-emit-payloads.interface';
import { environment } from '@env/environment';
import { Observable, Subject, Subscription } from 'rxjs';

@Injectable({
    providedIn: 'root',
})
export class GameService implements OnDestroy {
    private readonly http = inject(HttpClient);
    private readonly socketService = inject(SocketService);
    private readonly gameId = inject(GAME_ID, { optional: true });
    private readonly apiUrl = `${environment.serverUrl}/game`;
    private readonly subscriptions = new Subscription();

    public readonly onPlayerJoined$ = new Subject<PlayerJoinedPayload>();
    public readonly onPlayerDisconnected$ = new Subject<PlayerDisconnectedPayload>();
    public readonly onClosedGame$ = new Subject<ClosedGameRoomPayload>();
    public readonly onGameStateChanged$ = new Subject<GameStateChangedPayload>();

    public constructor() {
        if (this.gameId) {
            this.subscriptions.add(this.socketService.joinOnConnect(SocketEvents.JoinGameLobbyRoom, { gameId: this.gameId }));
        }
        this.setupSubscriptions();
    }

    private setupSubscriptions(): void {
        this.socketService.subscribe(SocketEvents.PlayerJoined, this.onPlayerJoined$);
        this.socketService.subscribe(SocketEvents.PlayerDisconnected, this.onPlayerDisconnected$);
        this.socketService.subscribe(SocketEvents.ClosedGameRoom, this.onClosedGame$);
        this.socketService.subscribe(SocketEvents.GameStateChanged, this.onGameStateChanged$);
    }

    public kickPlayer(payload: PlayerKickPayload): void {
        this.socketService.emit(SocketEvents.PlayerKick, payload);
    }

    startGame(payload: StartGamePayload): void {
        this.socketService.emit(SocketEvents.StartGame, payload);
    }

    playerMove(payload: PlayerMovePayload): void {
        this.socketService.emit(SocketEvents.PlayerMove, payload);
    }

    playerAttack(payload: PlayerAttackPayload): void {
        this.socketService.emit(SocketEvents.PlayerAttack, payload);
    }

    endTurn(payload: EndTurnPayload): void {
        this.socketService.emit(SocketEvents.EndTurn, payload);
    }

    giveUp(payload: GiveUpPayload): void {
        this.socketService.emit(SocketEvents.GiveUp, payload);
    }

    getMoves(payload: GetMovesPayload): void {
        this.socketService.emit(SocketEvents.GetMoves, payload);
    }

    getTileInfo(payload: GetTileInfoPayload): void {
        this.socketService.emit(SocketEvents.GetTileInfo, payload);
    }

    toggleDebug(payload: ToggleDebugPayload): void {
        this.socketService.emit(SocketEvents.ToggleDebug, payload);
    }

    ngOnDestroy(): void {
        this.subscriptions.unsubscribe();
        this.socketService.unSubscribe(SocketEvents.PlayerJoined);
        this.socketService.unSubscribe(SocketEvents.PlayerDisconnected);
        this.socketService.unSubscribe(SocketEvents.ClosedGameRoom);
        this.socketService.unSubscribe(SocketEvents.GameStateChanged);
    }

    public getGameById(gameId: string): Observable<GameInfo> {
        return this.http.get<GameInfo>(`${this.apiUrl}/${gameId}`);
    }

    public createGame(playerInfo: PlayerInfo, gameMapId: string): Observable<CreateGameResponse> {
        const body: CreateGameRequest = {
            playerInfo,
            gameMapId,
        };
        return this.http.post<CreateGameResponse>(this.apiUrl, body);
    }

    public deleteGame(gameId: string): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/${gameId}`);
    }

    public addPlayerToGame(gameId: string, playerInfo: PlayerInfo): Observable<Player> {
        return this.http.post<Player>(`${this.apiUrl}/${gameId}/player`, playerInfo);
    }
}
