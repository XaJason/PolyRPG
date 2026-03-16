import { HttpClient, HttpHeaders } from '@angular/common/http';
import { DestroyRef, Injectable, Signal, computed, inject, signal } from '@angular/core';
import { PlayerService } from '@app/services/player/player.service';
import { SocketService } from '@app/services/socket/socket.service';
import { GAME_ID } from '@app/tokens';
import { SOCKET_ID_HEADER, TILE_MOVEMENT_COST } from '@common/constants';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { CreateGameResponse } from '@common/interface/create-game-response.interface';
import { GameMap } from '@common/interface/game-map.interface';
import { CreateGameRequest, Game, GameInfo } from '@common/interface/game.interface';
import { Player, PlayerInfo } from '@common/interface/player.interface';
import {
    ClosedGameRoomPayload,
    CountdownInfoPayload,
    DebugInfoPayload,
    EndTurnPayload,
    GameOverPayload,
    GameStartedPayload,
    GameStateChangedPayload,
    LobbyNotificationPayload,
    MovesPayload,
    PlayerAttackPayload,
    PlayerAttackedPayload,
    PlayerDisconnectedPayload,
    PlayerJoinedPayload,
    PlayerKickPayload,
    PlayerMovePayload,
    PlayerMovedPayload,
    PlayerTeleportedPayload,
    SetDebugModePayload,
    StartGamePayload,
    TeleportPayload,
    TurnStartedPayload,
    TurnStartingPayload,
} from '@common/interface/socket-emit-payloads.interface';
import { environment } from '@env/environment';
import { Observable, Subject } from 'rxjs';
import { findPlayerById } from '@app/utils/player-lookup.utils';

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
    public readonly onGameStarted$ = new Subject<void>();
    public readonly onGameReady$ = new Subject<void>();
    public readonly onTurnStarting$ = new Subject<TurnStartingPayload>();
    public readonly onTurnStarted$ = new Subject<TurnStartedPayload>();
    public readonly onPlayerMoved$ = new Subject<PlayerMovedPayload>();
    public readonly onGameOver$ = new Subject<GameOverPayload>();

    private readonly game = signal<Game | null>(null);
    private readonly currentTurnPlayerId = signal<string | null>(null);
    public readonly currentTurnPlayer = computed(() => {
        const game = this.game();
        const playerId = this.currentTurnPlayerId();
        if (!game || !playerId) return null;

        return findPlayerById(playerId, game);
    });

    public readonly currentPlayerCount = computed(() => {
        const game = this.game();
        return game?.players.filter((player) => !player.state.hasLeftGame).length ?? 0;
    });

    private readonly countdownValue = signal<number>(0);

    private readonly availableMoves = signal<Coordinate[]>([]);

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
            this.socketService.unSubscribe(SocketEvents.GameStarting);
            this.socketService.unSubscribe(SocketEvents.GameStarted);
            this.socketService.unSubscribe(SocketEvents.CountdownInfo);
            this.socketService.unSubscribe(SocketEvents.TurnStarting);
            this.socketService.unSubscribe(SocketEvents.TurnStarted);
            this.socketService.unSubscribe(SocketEvents.PlayerMoved);
            this.socketService.unSubscribe(SocketEvents.PlayerAttacked);
            this.socketService.unSubscribe(SocketEvents.DebugInfo);
            this.socketService.unSubscribe(SocketEvents.PlayerTeleported);
            this.socketService.unSubscribe(SocketEvents.Moves);
            this.socketService.unSubscribe(SocketEvents.GameOver);
        });
    }

    private setupSubscriptions(): void {
        this.socketService.bindToSubject(SocketEvents.PlayerJoined, this.onPlayerJoined$);
        this.socketService.bindToSubject(SocketEvents.PlayerDisconnected, this.onPlayerDisconnected$);
        this.socketService.bindToSubject(SocketEvents.ClosedGameRoom, this.onClosedGame$);
        this.socketService.bindToSubject(SocketEvents.LobbyNotification, this.onLobbyNotification$);
        this.setupGameStateSubscriptions();
    }

    private setupGameStateSubscriptions(): void {
        this.setupGameStateChangedSubscription();
        this.setupTurnStartingSubscription();
        this.setupGameStartedSubscription();
        this.setupGameReadySubscription();
        this.setupTurnStartedSubscription();
        this.setupCountdownInfoSubscription();
        this.setupPlayerMovedSubscription();
        this.setupPlayerAttackedSubscription();
        this.setupGameOverSubscription();
        this.setupMovesSubscription();
        this.setupDebugInfoSubscription();
        this.setupPlayerTeleportedSubscription();
    }

    private setupGameStateChangedSubscription(): void {
        this.socketService.subscribe(SocketEvents.GameStateChanged, (data: GameStateChangedPayload) => {
            const modifiedGame = data.game;
            modifiedGame.turnOrder = this.game()?.turnOrder ?? modifiedGame.turnOrder;
            this.game.set(data.game);
            this.onGameStateChanged$.next(data);
        });
    }

    private setupTurnStartingSubscription(): void {
        this.socketService.subscribe(SocketEvents.TurnStarting, (data: TurnStartingPayload) => {
            this.currentTurnPlayerId.set(data.playerInTurnId);
            this.onTurnStarting$.next(data);
        });
    }

    private setupGameStartedSubscription(): void {
        this.socketService.subscribe(SocketEvents.GameStarting, (data: GameStartedPayload) => {
            this.game.set(data.initialGame);
            this.onGameStarted$.next();
        });
    }

    private setupGameReadySubscription(): void {
        this.socketService.subscribe(SocketEvents.GameStarted, () => {
            this.onGameReady$.next();
        });
    }

    private setupTurnStartedSubscription(): void {
        this.socketService.subscribe(SocketEvents.TurnStarted, (data: TurnStartedPayload) => {
            this.currentTurnPlayerId.set(data.currentTurnPlayerId);
            this.onTurnStarted$.next(data);
        });
    }

    private setupCountdownInfoSubscription(): void {
        this.socketService.subscribe(SocketEvents.CountdownInfo, (data: CountdownInfoPayload) => {
            this.countdownValue.set(data.countdown);
        });
    }

    private setupDebugInfoSubscription(): void {
        this.socketService.subscribe(SocketEvents.DebugInfo, (data: DebugInfoPayload) => {
            this.updateDebugMode(data.isDebugActive);
        });
    }

    private setupPlayerTeleportedSubscription(): void {
        this.socketService.subscribe(SocketEvents.PlayerTeleported, (data: PlayerTeleportedPayload) => {
            this.updateGamePlayers(data.players);
        });
    }

    private updateDebugMode(isDebugMode: boolean): void {
        const currentGame = this.game();
        if (!currentGame) return;
        this.game.set({ ...currentGame, debugMode: isDebugMode });
    }

    private updateGamePlayers(players: Player[]): void {
        const currentGame = this.game();
        if (!currentGame) return;
        this.game.set({ ...currentGame, players });
    }

    private setupPlayerMovedSubscription(): void {
        this.socketService.subscribe(SocketEvents.PlayerMoved, (data: PlayerMovedPayload) => {
            this.game.update((current) => (current ? { ...current, players: data.players } : null));
        });
    }

    private setupMovesSubscription(): void {
        this.socketService.subscribe(SocketEvents.Moves, (data: MovesPayload) => {
            this.availableMoves.set(data.moves);
        });
    }

    private setupPlayerAttackedSubscription(): void {
        this.socketService.subscribe(SocketEvents.PlayerAttacked, (data: PlayerAttackedPayload) => {
            this.game.update((current) => (current ? { ...current, players: data.players } : null));
        });
    }

    private setupGameOverSubscription(): void {
        this.socketService.bindToSubject(SocketEvents.GameOver, this.onGameOver$);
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

    public toggleDebugMode(payload: SetDebugModePayload): void {
        this.socketService.emit(SocketEvents.SetDebugMode, payload);
    }

    public teleport(payload: TeleportPayload): void {
        this.socketService.emit(SocketEvents.Teleport, payload);
    }

    public getGameById(gameId: string): Observable<GameInfo> {
        return this.http.get<GameInfo>(`${this.apiUrl}/${gameId}`);
    }

    public getGame(): Signal<Game | null> {
        return this.game.asReadonly();
    }

    public getCurrentTurnPlayerId(): Signal<string | null> {
        return this.currentTurnPlayerId.asReadonly();
    }

    public getAvailableMoves(): Signal<Coordinate[] | undefined> {
        return this.availableMoves.asReadonly();
    }

    public getCountdown(): Signal<number> {
        return this.countdownValue.asReadonly();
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
        const url = `${this.apiUrl}/${gameId}/player`;
        return this.http.post<Player>(url, playerInfo);
    }

    public removePlayerFromGame(gameId: string, playerId: string): Observable<void> {
        const headers = new HttpHeaders().set(SOCKET_ID_HEADER, this.socketService.getSocketId());
        return this.http.delete<void>(`${this.apiUrl}/${gameId}/player/${playerId}`, {
            headers,
        });
    }

    public isDebugMode(): boolean {
        const game = this.game();
        return game?.debugMode ?? false;
    }

    public attemptDebugModeToggle(): void {
        const game = this.game();
        const self = this.playerService.getPlayer();
        if (!game || !self) return;
        if (!self.isHost) return;

        this.toggleDebugMode({
            gameId: game.id,
            debugMode: !game.debugMode,
        });
    }

    public attemptPlayerTeleport(position: Coordinate): void {
        const game = this.game();
        const selfPlayer = this.playerService.getPlayer();

        if (!game || !selfPlayer) return;
        if (!this.isDebugMode()) return;
        if (this.currentTurnPlayerId() !== selfPlayer.id) return;
        if (!this.isFreeTerrainTile(position)) return;

        this.teleport({
            gameId: game.id,
            playerId: selfPlayer.id,
            destination: position,
        });
    }

    private isFreeTerrainTile(position: Coordinate): boolean {
        const map = this.game()?.gameMap;
        if (!map) return false;

        if (GameService.isOutOfBounds(position, map)) return false;

        const tile = map.tiles[position.x][position.y];
        if (!tile || tile.object) return false;
        if (TILE_MOVEMENT_COST[tile.terrainType] === -1) return false;

        return !this.isTileOccupied(position);
    }

    private isTileOccupied(position: Coordinate): boolean {
        return (this.game()?.players ?? []).some((player) => {
            return GameService.isPlayerAtPosition(player, position) && !player.state.hasLeftGame;
        });
    }

    private static isOutOfBounds(position: Coordinate, map: GameMap): boolean {
        const rows = map.tiles.length;
        const cols = map.tiles[0]?.length ?? 0;
        const outOfHorizontalBounds = position.x < 0 || position.x >= rows;
        const outOfVerticalBounds = position.y < 0 || position.y >= cols;
        return outOfHorizontalBounds || outOfVerticalBounds;
    }

    private static isPlayerAtPosition(player: Player, position: Coordinate) {
        return player.state.position?.x === position.x && player.state.position?.y === position.y;
    }
}
