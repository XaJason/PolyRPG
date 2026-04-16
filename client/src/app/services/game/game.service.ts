import { Injectable, Signal, computed, inject } from '@angular/core';
import { PlayerService } from '@app/services/player/player.service';
import { Coordinate } from '@common/interface/coordinate.interface';
import { CreateGameResponse } from '@common/interface/create-game-response.interface';
import { AddVirtualPlayerRequest, Game, GameInfo } from '@common/interface/game.interface';
import { Player, PlayerInfo } from '@common/interface/player.interface';
import {
    ChoosePosturePayload,
    CombatInfoPayload,
    EndTurnPayload,
    PlayerActionPayload,
    PlayerKickPayload,
    PlayerMovePayload,
    SanctuaryInteractionPayload,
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

const SECONDS_PER_MINUTE = 60;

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
    readonly onCombatNextRound$ = this.gameSocketService.onCombatNextRound$;
    readonly onCombatEnded$ = this.gameSocketService.onCombatEnded$;
    readonly onCombatFinalResults$ = this.gameSocketService.onCombatFinalResults$;
    readonly onActionResultMessage$ = this.gameSocketService.onActionResultMessage$;

    readonly currentTurnPlayer = this.gameStoreService.getCurrentTurnPlayer();
    readonly currentPlayerCount = this.gameStoreService.getCurrentPlayerCount();
    readonly startPointOwnerByKeyMap = this.gameStoreService.startPointOwnerByKeyMap;

    kickHumanPlayer(payload: PlayerKickPayload): void {
        this.gameCommandService.kickPlayer(payload);
    }

    playerMove(payload: PlayerMovePayload): void {
        this.gameCommandService.playerMove(payload);
    }

    playerAttack(payload: PlayerActionPayload): void {
        this.gameCommandService.playerAttack(payload);
    }

    toggleDoor(payload: PlayerActionPayload): void {
        this.gameCommandService.toggleDoor(payload);
    }

    interactWithSanctuary(payload: SanctuaryInteractionPayload): void {
        this.gameCommandService.interactWithSanctuary(payload);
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

    isCombatActive(): Signal<boolean> {
        return this.gameStoreService.isCombatActive();
    }

    getPlayersInCombat(): Signal<Player[] | null> {
        return this.gameStoreService.getPlayersInCombat();
    }

    getCombatInfo(): Signal<CombatInfoPayload | null> {
        return this.gameStoreService.getCombatInfo();
    }

    getCountdown(): Signal<number> {
        return this.gameStoreService.getCountdown();
    }

    getCombatCountdown(): Signal<number> {
        return this.gameStoreService.getCombatCountdown();
    }

    getDuration(): Signal<number> {
        return this.gameStoreService.gameDuration;
    }

    formattedGameDuration = computed(() => {
        const duration = this.getDuration()();
        const minutes = Math.floor(duration / SECONDS_PER_MINUTE)
            .toString()
            .padStart(2, '0');
        const seconds = (duration % SECONDS_PER_MINUTE).toString().padStart(2, '0');
        return `${minutes}:${seconds}`;
    });

    createGame(playerInfo: PlayerInfo, gameMapId: string): Observable<CreateGameResponse> {
        return this.gameApiService.createGame(playerInfo, gameMapId);
    }

    deleteGame(gameId: string): Observable<void> {
        return this.gameApiService.deleteGame(gameId);
    }

    startGame(payload: StartGamePayload): void {
        this.gameCommandService.startGame(payload);
    }

    choosePosture(payload: ChoosePosturePayload): void {
        this.gameCommandService.choosePosture(payload);
    }

    addPlayerToGame(gameId: string, playerInfo: PlayerInfo): Observable<Player> {
        return this.gameApiService.addPlayerToGame(gameId, playerInfo);
    }

    addVirtualPlayerToGame(gameId: string, payload: AddVirtualPlayerRequest): Observable<Player> {
        return this.gameApiService.addVirtualPlayerToGame(gameId, payload);
    }

    removeVirtualPlayer(gameId: string, playerId: string): Observable<void> {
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
        if (game.pendingFlagTransfer?.initiatorName === selfPlayer.name) return;
        if (!isFreeTerrainTile(position, game)) return;

        this.teleport({
            gameId: game.id,
            playerId: selfPlayer.id,
            destination: position,
        });
    }
}
