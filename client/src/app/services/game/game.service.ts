import { HttpClient, HttpHeaders } from '@angular/common/http';
import { DestroyRef, Injectable, inject } from '@angular/core';
import { PlayerService } from '@app/services/player/player.service';
import { SocketService } from '@app/services/socket/socket.service';
import { GAME_ID } from '@app/tokens';
import { SOCKET_ID_HEADER } from '@common/constants';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { CreateGameResponse } from '@common/interface/create-game-response.interface';
import { CreateGameRequest, GameInfo } from '@common/interface/game.interface';
import { Player, PlayerInfo } from '@common/interface/player.interface';
import {
    ClosedGameRoomPayload,
    GameStateChangedPayload,
    LobbyNotificationPayload,
    PlayerDisconnectedPayload,
    PlayerJoinedPayload,
    PlayerKickPayload,
    PlayerMovePayload,
    PlayerAttackPayload,
    EndTurnPayload,
    GiveUpPayload,
    ToggleDebugPayload,
} from '@common/interface/socket-emit-payloads.interface';
import { environment } from '@env/environment';
import { Observable, Subject } from 'rxjs';

@Injectable({
    providedIn: 'root',
})
export class GameService {
    private readonly http = inject(HttpClient);
    private readonly socketService = inject(SocketService);
    private readonly playerService = inject(PlayerService);
    private readonly gameId = inject(GAME_ID, { optional: true });
    private readonly destroyRef = inject(DestroyRef);
    private readonly apiUrl = `${environment.serverUrl}/game`;

    public readonly onPlayerJoined$ = new Subject<PlayerJoinedPayload>();
    public readonly onPlayerDisconnected$ = new Subject<PlayerDisconnectedPayload>();
    public readonly onClosedGame$ = new Subject<ClosedGameRoomPayload>();
    public readonly onGameStateChanged$ = new Subject<GameStateChangedPayload>();
    public readonly onLobbyNotification$ = new Subject<LobbyNotificationPayload>();

    public constructor() {
        const playerId = this.playerService.getPlayer()?.id;
        if (this.gameId && playerId) {
            this.socketService.joinOnConnect(SocketEvents.JoinGameLobbyRoom, { gameId: this.gameId }, this.destroyRef);
            this.socketService.joinOnConnect(SocketEvents.JoinGameRoom, { gameId: this.gameId, playerId }, this.destroyRef);
        }
        this.setupSubscriptions();
        this.destroyRef.onDestroy(() => {
            this.socketService.unSubscribe(SocketEvents.PlayerJoined);
            this.socketService.unSubscribe(SocketEvents.PlayerDisconnected);
            this.socketService.unSubscribe(SocketEvents.ClosedGameRoom);
            this.socketService.unSubscribe(SocketEvents.GameStateChanged);
            this.socketService.unSubscribe(SocketEvents.LobbyNotification);
        });
    }

    private setupSubscriptions(): void {
        this.socketService.subscribe(SocketEvents.PlayerJoined, this.onPlayerJoined$);
        this.socketService.subscribe(SocketEvents.PlayerDisconnected, this.onPlayerDisconnected$);
        this.socketService.subscribe(SocketEvents.ClosedGameRoom, this.onClosedGame$);
        this.socketService.subscribe(SocketEvents.GameStateChanged, this.onGameStateChanged$);
        this.socketService.subscribe(SocketEvents.LobbyNotification, this.onLobbyNotification$);
    }

    public kickPlayer(payload: PlayerKickPayload): void {
        this.socketService.emit(SocketEvents.PlayerKick, payload);
    }

    public playerMove(payload: PlayerMovePayload): void {
        this.socketService.emit(SocketEvents.PlayerMove, payload);
    }

    public playerAttack(payload: PlayerAttackPayload): void {
        this.socketService.emit(SocketEvents.PlayerAttack, payload);
    }

    public endTurn(payload: EndTurnPayload): void {
        this.socketService.emit(SocketEvents.EndTurn, payload);
    }

    public giveUp(payload: GiveUpPayload): void {
        this.socketService.emit(SocketEvents.GiveUp, payload);
    }

    public toggleDebug(payload: ToggleDebugPayload): void {
        this.socketService.emit(SocketEvents.SetDebugMode, payload); // TODO: Nils will update it when working on the debug mode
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

    public startGame(gameId: string): Observable<void> {
        return this.http.put<void>(`${this.apiUrl}/${gameId}`, { isStarted: true });
    }

    public addPlayerToGame(gameId: string, playerInfo: PlayerInfo): Observable<Player> {
        return this.http.post<Player>(`${this.apiUrl}/${gameId}/player`, playerInfo);
    }

    public removePlayerFromGame(gameId: string, playerId: string): Observable<void> {
        const headers = new HttpHeaders().set(SOCKET_ID_HEADER, this.socketService.getSocketId());
        return this.http.delete<void>(`${this.apiUrl}/${gameId}/player/${playerId}`, {
            headers,
        });
    }
}
