import { Injectable, Signal, inject } from '@angular/core';
import { PlayerService } from '@app/services/player/player.service';
import { Coordinate } from '@common/interface/coordinate.interface';
import { CreateGameResponse } from '@common/interface/create-game-response.interface';
import { Game, GameInfo } from '@common/interface/game.interface';
import { Player, PlayerInfo } from '@common/interface/player.interface';
import {
    EndTurnPayload,
    PlayerAttackPayload,
    PlayerKickPayload,
    PlayerMovePayload,
    SetDebugModePayload,
    StartGamePayload,
    TeleportPayload,
} from '@common/interface/socket-emit-payloads.interface';
import { Observable } from 'rxjs';
import { GameApiService } from './api/game-api.service';
import { GameCommandService } from './command/game-command.service';
import { GameSocketService } from './socket/game-socket.service';
import { GameStoreService } from './store/game-store.service';
import { isFreeTerrainTile } from './terrain/game-terrain.utils';

@Injectable({
    providedIn: 'root',
})
export class GameService {
    private readonly gameApiService = inject(GameApiService);
    private readonly gameCommandService = inject(GameCommandService);
    private readonly gameSocketService = inject(GameSocketService);
    private readonly gameStoreService = inject(GameStoreService);
    private readonly playerService = inject(PlayerService);
    readonly onPlayerJoined$ = this.gameSocketService.onPlayerJoined$;
    readonly onPlayerDisconnected$ = this.gameSocketService.onPlayerDisconnected$;
    readonly onClosedGame$ = this.gameSocketService.onClosedGame$;
    readonly onGameStateChanged$ = this.gameSocketService.onGameStateChanged$;
    readonly onLobbyNotification$ = this.gameSocketService.onLobbyNotification$;
    readonly onGameStarted$ = this.gameSocketService.onGameStarted$;
    readonly onGameReady$ = this.gameSocketService.onGameReady$;
    readonly onTurnStarting$ = this.gameSocketService.onTurnStarting$;
    readonly onTurnStarted$ = this.gameSocketService.onTurnStarted$;
    readonly onPlayerMoved$ = this.gameSocketService.onPlayerMoved$;
    readonly onGameOver$ = this.gameSocketService.onGameOver$;

    readonly currentTurnPlayer = this.gameStoreService.currentTurnPlayer;
    readonly currentPlayerCount = this.gameStoreService.currentPlayerCount;

    kickPlayer(payload: PlayerKickPayload): void {
        this.gameCommandService.kickPlayer(payload);
    }

    playerMove(payload: PlayerMovePayload): void {
        this.gameCommandService.playerMove(payload);
    }

    playerAttack(payload: PlayerAttackPayload): void {
        this.gameCommandService.playerAttack(payload);
    }

    endTurn(payload: EndTurnPayload): void {
        this.gameCommandService.endTurn(payload);
    }

    toggleDebugMode(payload: SetDebugModePayload): void {
        this.gameCommandService.toggleDebugMode(payload);
    }

    teleport(payload: TeleportPayload): void {
        this.gameCommandService.teleport(payload);
    }

    getGameById(gameId: string): Observable<GameInfo> {
        return this.gameApiService.getGameById(gameId);
    }

    getGame(): Signal<Game | null> {
        return this.gameStoreService.getGame();
    }

    getCurrentTurnPlayerId(): Signal<string | null> {
        return this.gameStoreService.getCurrentTurnPlayerId();
    }

    getAvailableMoves(): Signal<Coordinate[] | undefined> {
        return this.gameStoreService.getAvailableMoves();
    }

    getCountdown(): Signal<number> {
        return this.gameStoreService.getCountdown();
    }

    getIsPreTurnNotificationVisible(): Signal<boolean> {
        return this.gameStoreService.getIsPreTurnNotificationVisible();
    }

    getIsActionTargetSelectionActive(): Signal<boolean> {
        return this.gameStoreService.getIsActionTargetSelectionActive();
    }

    getIsGameReady(): Signal<boolean> {
        return this.gameStoreService.getIsGameReady();
    }

    getSelfPlayer() {
        return this.gameStoreService.selfPlayer;
    }

    getIsSelfInTurn() {
        return this.gameStoreService.isSelfInTurn;
    }

    getCanInteractDuringTurn() {
        return this.gameStoreService.canInteractDuringTurn;
    }

    getActionTargetTiles() {
        return this.gameStoreService.actionTargetTiles;
    }

    getHasAttackableAdjacentEnemy() {
        return this.gameStoreService.hasAttackableAdjacentEnemy;
    }

    setActionTargetSelectionActive(value: boolean): void {
        this.gameStoreService.setIsActionTargetSelectionActive(value);
    }

    toggleActionTargetSelection(): void {
        this.gameStoreService.toggleIsActionTargetSelectionActive();
    }

    createGame(playerInfo: PlayerInfo, gameMapId: string): Observable<CreateGameResponse> {
        return this.gameApiService.createGame(playerInfo, gameMapId);
    }

    deleteGame(gameId: string): Observable<void> {
        return this.gameApiService.deleteGame(gameId);
    }

    startGame(payload: StartGamePayload): void {
        this.gameCommandService.startGame(payload);
    }

    addPlayerToGame(gameId: string, playerInfo: PlayerInfo): Observable<Player> {
        return this.gameApiService.addPlayerToGame(gameId, playerInfo);
    }

    removePlayerFromGame(gameId: string, playerId: string): Observable<void> {
        return this.gameApiService.removePlayerFromGame(gameId, playerId);
    }

    isDebugMode(): boolean {
        return this.gameStoreService.isDebugMode();
    }

    attemptDebugModeToggle(): void {
        const game = this.gameStoreService.getGame()();
        const self = this.playerService.getPlayer();
        if (!game || !self) return;
        if (!self.isHost) return;

        this.toggleDebugMode({
            gameId: game.id,
            debugMode: !game.debugMode,
        });
    }

    attemptPlayerTeleport(position: Coordinate): void {
        const game = this.gameStoreService.getGame()();
        const selfPlayer = this.playerService.getPlayer();

        if (!game || !selfPlayer) return;
        if (!this.isDebugMode()) return;
        if (this.gameStoreService.getCurrentTurnPlayerId()() !== selfPlayer.id) return;
        if (!isFreeTerrainTile(position, game)) return;

        this.teleport({
            gameId: game.id,
            playerId: selfPlayer.id,
            destination: position,
        });
    }
}
