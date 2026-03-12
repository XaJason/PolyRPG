import { HttpClient, HttpHeaders } from '@angular/common/http';
import { DestroyRef, Injectable, Signal, inject, signal } from '@angular/core';
import { PlayerService } from '@app/services/player/player.service';
import { SocketService } from '@app/services/socket/socket.service';
import { GAME_ID } from '@app/tokens';
import { SOCKET_ID_HEADER } from '@common/constants';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { CreateGameResponse } from '@common/interface/create-game-response.interface';
import { CreateGameRequest, Game, GameInfo } from '@common/interface/game.interface';
import { Player, PlayerInfo } from '@common/interface/player.interface';
import {
    ClosedGameRoomPayload,
    EndTurnPayload,
    GameStartedPayload,
    GameStateChangedPayload,
    GiveUpPayload,
    LobbyNotificationPayload,
    PlayerAttackPayload,
    PlayerDisconnectedPayload,
    PlayerJoinedPayload,
    PlayerKickPayload,
    PlayerMovePayload,
    StartGamePayload,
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
    public readonly onGameStarted$ = new Subject<GameStartedPayload>();
    public readonly moveToGamePage$ = new Subject<void>();

    private readonly game = signal<Game | null>(null);

    public constructor() {
        const playerId = this.playerService.getPlayer()?.id;
        if (this.gameId && playerId) {
            this.socketService.joinOnConnect(SocketEvents.JoinGameLobbyRoom, { gameId: this.gameId }, this.destroyRef);
            this.socketService.joinOnConnect(SocketEvents.JoinGameRoom, { gameId: this.gameId, playerId }, this.destroyRef);
        }
        this.setupSubscriptions();

        this.onGameStarted$.subscribe((data) => {
            this.game.set(data.initialGame);
            this.moveToGamePage$.next();
        });

        this.destroyRef.onDestroy(() => {
            this.socketService.unSubscribe(SocketEvents.PlayerJoined);
            this.socketService.unSubscribe(SocketEvents.PlayerDisconnected);
            this.socketService.unSubscribe(SocketEvents.ClosedGameRoom);
            this.socketService.unSubscribe(SocketEvents.GameStateChanged);
            this.socketService.unSubscribe(SocketEvents.LobbyNotification);
            this.socketService.unSubscribe(SocketEvents.GameStarted);
        });
    }

    private setupSubscriptions(): void {
        this.socketService.subscribe(SocketEvents.PlayerJoined, this.onPlayerJoined$);
        this.socketService.subscribe(SocketEvents.PlayerDisconnected, this.onPlayerDisconnected$);
        this.socketService.subscribe(SocketEvents.ClosedGameRoom, this.onClosedGame$);
        this.socketService.subscribe(SocketEvents.GameStateChanged, this.onGameStateChanged$);
        this.socketService.subscribe(SocketEvents.LobbyNotification, this.onLobbyNotification$);
        this.socketService.subscribe(SocketEvents.GameStarted, this.onGameStarted$);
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

    // public toggleDebug(payload: ): void {
    //     this.socketService.emit(SocketEvents.SetDebugMode, payload); // TODO: Nils will update it when working on the debug mode
    // }

    public getGameById(gameId: string): Observable<GameInfo> {
        return this.http.get<GameInfo>(`${this.apiUrl}/${gameId}`);
    }

    public getGame(): Signal<Game | null> {
        return this.game.asReadonly();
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

    public startGame(payload: StartGamePayload): void {
        this.socketService.emit(SocketEvents.StartGame, payload);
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
