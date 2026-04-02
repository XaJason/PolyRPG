import { ON_EVENT_OPTIONS } from '@app/constants/event.constants';
import { PLAYER_GAVE_UP_MESSAGE } from '@app/constants/game-page.constants';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { PlayerActionPayloadDto, PlayerMovePayloadDto } from '@app/model/dto/socket/socket-game-action.payload.dto';
import { StartGamePayloadDto } from '@app/model/dto/socket/socket-game-start.payload.dto';
import { ErrorSchema } from '@app/model/schema/error.interface';
import {
    InternalEndTurnPayload,
    InternalFlagTransferredPayload,
    InternalGiveUpPayload,
    InternalSanctuaryInteractionPayload,
    InternalSetDebugModePayload,
    InternalTeleportPayload,
} from '@app/model/schema/events/domain-event-payloads.interface';
import { FullGame } from '@app/model/schema/full-game.interface';
import { GameJoinService } from '@app/services/game/join/game-join.service';
import { GameMovementService } from '@app/services/game/movement/game-movement.service';
import { computeReachableTiles } from '@app/services/game/movement/reachability/game-movement-reachability.utils';
import { GameSanctuaryService } from '@app/services/game/sanctuary/game-sanctuary.service';
import { getStartingPositions } from '@app/services/game/shared/game-movement.utils';
import { findPlayerById, isPlayerInTurn } from '@app/services/game/shared/game-player-query.utils';
import {
    ensurePlayerTrackedStatsInitialized,
    ensureRuntimeStatsInitialized,
    markVisitedTile,
} from '@app/services/game/stats/game-stats-tracker.utils';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { TurnManagerService } from '@app/services/turn-manager/turn-manager.service';
import { RANDOMIZING_FACTOR } from '@common/constants';
import { ErrorType } from '@common/enum/error-type.enum';
import { TurnState } from '@common/enum/turn-state.enum';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter/dist/decorators/on-event.decorator';

// AI Declaration: Some of the player leave state bugs were debugged and fixed with the help of AI.

@Injectable()
export class GameLogicService {
    private turnManagers = new Map<string, TurnManagerService>();
    private logger = new Logger(GameLogicService.name);

    // We're allowing this constructor to have many parameters. Since this service acts as the orchestrator
    // for the game logic and we've done a lot of refactoring into different services to augment modularity,
    // reduce file size and follow good class responsability practices, this is necessary
    // eslint-disable-next-line max-params
    constructor(
        private readonly gameStoreService: GameStoreService,
        private readonly socketEmitService: SocketEmitService,
        private readonly playerService: PlayerService,
        private readonly gameMovementService: GameMovementService,
        private readonly gameSanctuaryService: GameSanctuaryService,
        private readonly gameJoinService: GameJoinService,
    ) {}

    @OnEvent(DomainEvents.StartGame, ON_EVENT_OPTIONS)
    async startGame(data: StartGamePayloadDto): Promise<void> {
        const game = await this.gameStoreService.getFullGame(data.gameId);

        game.isStarted = true;
        game.startedAtMs = Date.now();
        ensureRuntimeStatsInitialized(game);
        for (const player of game.players) {
            ensurePlayerTrackedStatsInitialized(player);
        }

        this.assignStartingPositions(game);
        await this.gameStoreService.updateGame(game);
        await this.gameJoinService.waitForAllPlayersGameJoined(data.gameId, game);

        const timer = new TurnManagerService(data.gameId, this.socketEmitService);
        this.turnManagers.set(data.gameId, timer);

        timer.phase$.subscribe((phase) => {
            void this.handleTurnPhase(phase, data.gameId).catch((error: unknown) => {
                const trace = error instanceof Error ? error.stack : undefined;
                this.logger.error(`Unhandled turn phase error for game ${data.gameId}`, trace);
                this.cleanupGame(data.gameId);
            });
        });

        this.socketEmitService.emitGameStarted(data.gameId);
        this.gameJoinService.cleanupGameJoin(data.gameId);

        await this.startTurn(game);
    }

    private async handleTurnPhase(phase: TurnState, gameId: string): Promise<void> {
        let currentGame: FullGame;
        try {
            currentGame = await this.gameStoreService.getFullGame(gameId);
        } catch {
            this.cleanupGame(gameId);
            return;
        }

        switch (phase) {
            case TurnState.Starting:
                this.startingTurnPhase(currentGame);
                break;
            case TurnState.Active:
                this.activeTurnPhase(currentGame);
                break;
            case TurnState.Ended:
                await this.endingTurnPhase(currentGame);
                break;
        }
    }

    private startingTurnPhase(game: Game): void {
        const currentPlayerId = game.turnOrder[game.currentPlayerIndex];
        const currentPlayer = findPlayerById(currentPlayerId, game);
        if (!currentPlayer) return;

        const newMoves = computeReachableTiles(game, currentPlayer);
        const socketId = this.playerService.getSocketIdFromPlayerId(game.id, currentPlayerId);
        if (socketId) {
            this.socketEmitService.emitMoves(socketId, { moves: newMoves });
        }
        this.socketEmitService.emitTurnStarting(game.id, { playerInTurnId: currentPlayerId });
        this.socketEmitService.emitLog(game.id, {
            log: {
                text: `Début du tour de ${currentPlayer.name}.`,
                playersInvolved: [currentPlayer.name],
                time: new Date().toISOString(),
            },
        });
    }

    private activeTurnPhase(game: Game): void {
        const currentTurnPlayerId = game.turnOrder[game.currentPlayerIndex];
        if (!currentTurnPlayerId) return;

        this.socketEmitService.emitTurnStarted(game.id, { currentTurnPlayerId });
    }

    private async endingTurnPhase(game: Game): Promise<void> {
        this.socketEmitService.emitTurnEnded(game.id);

        const currentTurnPlayerId = game.turnOrder[game.currentPlayerIndex];
        const socketId = this.playerService.getSocketIdFromPlayerId(game.id, currentTurnPlayerId);
        if (socketId) {
            this.socketEmitService.emitMoves(socketId, { moves: [] });
        }

        if (game.turnOrder.length === 0) {
            this.cleanupGame(game.id);
            return;
        }

        const endingPlayer = findPlayerById(currentTurnPlayerId, game);
        if (endingPlayer) {
            endingPlayer.stats.numberOfTurns++;
            this.gameSanctuaryService.updateEndingPlayerCombatSanctuaryBonus(endingPlayer);
            this.resetPlayerTurnResources(endingPlayer);
        }
        this.gameSanctuaryService.decrementSanctuaryCooldowns(game);

        game.currentPlayerIndex = (game.currentPlayerIndex + 1) % game.turnOrder.length;
        await this.gameStoreService.updateGame(game).catch((error: ErrorSchema) => {
            if (error.type === ErrorType.NotFound) return;
            this.logger.error(`Failed to update game ${game.id} during turn end: ${error.message}`);
            this.cleanupGame(game.id);
        });
        this.socketEmitService.emitUpdateGame({ game });
        this.turnManagers.get(game.id)?.startTurn();
    }

    @OnEvent(DomainEvents.PlayerMove, ON_EVENT_OPTIONS)
    async playerMove(data: PlayerMovePayloadDto): Promise<void> {
        const result = await this.gameMovementService.handlePlayerMove(data);
        if (!result) return;
        if (result.shouldEndTurn) {
            this.endTurn(result.game, result.playerId);
        }
    }

    @OnEvent(DomainEvents.EndTurn, ON_EVENT_OPTIONS)
    async handleEndTurn(data: InternalEndTurnPayload): Promise<void> {
        const game = await this.gameStoreService.getGame(data.gameId);
        const requesterInfo = this.playerService.getPlayerAndGameFromSocketId(data.socketId);

        if (!requesterInfo) return;
        if (requesterInfo.gameId !== data.gameId) return;

        if (isPlayerInTurn(requesterInfo.playerId, game)) {
            this.endTurn(game, requesterInfo.playerId);
            return;
        }

        if (!game.debugMode) return;

        const requester = findPlayerById(requesterInfo.playerId, game);
        if (!requester || !requester.isHost) return;

        const currentPlayerId = game.turnOrder[game.currentPlayerIndex];
        if (currentPlayerId) this.endTurn(game, currentPlayerId);
    }

    @OnEvent(DomainEvents.GiveUp, ON_EVENT_OPTIONS)
    async giveUp(data: InternalGiveUpPayload): Promise<void> {
        if (data.alreadyRemoved) {
            await this.handleAlreadyRemovedGiveUp(data);
            return;
        }

        const socketId = this.playerService.getSocketIdFromPlayerId(data.gameId, data.playerId);
        if (!socketId) return;

        const game = await this.gameStoreService.getFullGame(data.gameId);
        const leavingPlayerTurnIndex = game.turnOrder.indexOf(data.playerId);
        const wasCurrentPlayer = leavingPlayerTurnIndex === game.currentPlayerIndex;
        const leavingPlayer = findPlayerById(data.playerId, game);

        this.socketEmitService.emitClosedGameRoom(socketId, game.id, { reason: PLAYER_GAVE_UP_MESSAGE });
        await this.gameStoreService.removePlayerFromGame(data.gameId, data.playerId, socketId);

        if (game.turnOrder.length <= 1) {
            this.handleGameEndAfterGiveUp(game, data);
            return;
        }

        await this.handlePlayerGiveUp(game, data, leavingPlayer, wasCurrentPlayer);
    }

    private handleGameEndAfterGiveUp(game: FullGame, data: InternalGiveUpPayload): void {
        const activePlayerNames = game.players
            .filter((player) => player.id !== data.playerId && !player.state.hasLeftGame)
            .map((player) => player.name);

        this.socketEmitService.emitLog(data.gameId, {
            log: {
                text: `Fin de partie. Joueurs actifs: ${activePlayerNames.join(', ')}`,
                playersInvolved: activePlayerNames,
                time: new Date().toISOString(),
            },
        });
        this.cleanupGame(data.gameId);
        this.socketEmitService.emitGameCancelled(data.gameId);
    }

    private async handlePlayerGiveUp(
        game: Game,
        data: InternalGiveUpPayload,
        leavingPlayer: Player | null,
        wasCurrentPlayer: boolean,
    ): Promise<void> {
        this.socketEmitService.emitPlayerLeft(data.gameId, { leavingPlayerId: data.playerId });
        if (leavingPlayer) {
            this.socketEmitService.emitLog(game.id, {
                log: {
                    text: `${leavingPlayer.name} a abandonné la partie.`,
                    playersInvolved: [leavingPlayer.name],
                    time: new Date().toISOString(),
                },
            });
        }

        if (wasCurrentPlayer) {
            game.currentPlayerIndex = game.currentPlayerIndex % game.turnOrder.length;
            await this.gameStoreService.updateGame(game);
            this.turnManagers.get(data.gameId)?.endTurn();
            return;
        }

        this.emitCurrentTurnMoves(game);
    }

    private async handleAlreadyRemovedGiveUp(data: InternalGiveUpPayload): Promise<void> {
        if (data.wasCurrentPlayer) {
            this.turnManagers.get(data.gameId)?.endTurn();
            return;
        }

        let game: Game | null;
        try {
            game = await this.gameStoreService.getGame(data.gameId);
        } catch {
            game = null;
        }
        if (!game) return;

        this.emitCurrentTurnMoves(game);
    }

    @OnEvent(DomainEvents.Teleport, ON_EVENT_OPTIONS)
    async teleport(data: InternalTeleportPayload): Promise<void> {
        await this.gameMovementService.handleTeleport(data);
    }

    @OnEvent(DomainEvents.DoorToggle, ON_EVENT_OPTIONS)
    async toggleDoor(data: PlayerActionPayloadDto): Promise<void> {
        await this.gameMovementService.toggleDoor(data);
    }

    @OnEvent(DomainEvents.SanctuaryInteract, ON_EVENT_OPTIONS)
    async handleSanctuaryInteraction(data: InternalSanctuaryInteractionPayload): Promise<void> {
        await this.gameSanctuaryService.handleSanctuaryInteraction(data);
    }

    @OnEvent(DomainEvents.SetDebugMode, ON_EVENT_OPTIONS)
    async setDebugMode(data: InternalSetDebugModePayload): Promise<void> {
        const game = await this.gameStoreService.getGame(data.gameId);
        const socketPlayerInfo = this.playerService.getPlayerAndGameFromSocketId(data.socketId);
        if (!socketPlayerInfo || socketPlayerInfo.gameId !== data.gameId) return;

        const player = findPlayerById(socketPlayerInfo.playerId, game);
        if (!player || !player.isHost) return;

        game.debugMode = data.debugMode;
        await this.gameStoreService.updateGame(game);
        this.socketEmitService.emitDebugInfo(data.gameId, {
            isDebugActive: game.debugMode,
        });
        this.socketEmitService.emitLog(data.gameId, {
            log: {
                text: `${player.name} a ${game.debugMode ? 'active' : 'desactive'} le mode de debogage.`,
                playersInvolved: [player.name],
                time: new Date().toISOString(),
            },
        });
    }

    @OnEvent(DomainEvents.FlagTransferred, ON_EVENT_OPTIONS)
    handleFlagTransferred(data: InternalFlagTransferredPayload): void {
        const transferSource = data.fromPlayerName ? `${data.fromPlayerName} -> ` : '';
        this.socketEmitService.emitLog(data.gameId, {
            log: {
                text: `Transfert de drapeau: ${transferSource}${data.toPlayerName}.`,
                playersInvolved: data.fromPlayerName ? [data.fromPlayerName, data.toPlayerName] : [data.toPlayerName],
                time: new Date().toISOString(),
            },
        });
    }

    private cleanupGame(gameId: string): void {
        this.turnManagers.get(gameId)?.destroy();
        this.turnManagers.delete(gameId);
        this.gameJoinService.cleanupGameJoin(gameId);
    }

    private resetCurrentTurnResources(game: Game): boolean {
        const currentPlayerId = game.turnOrder[game.currentPlayerIndex];
        const currentPlayer = findPlayerById(currentPlayerId, game);

        if (!currentPlayer) return false;

        this.resetPlayerTurnResources(currentPlayer);
        return true;
    }

    private resetPlayerTurnResources(player: NonNullable<ReturnType<typeof findPlayerById>>): void {
        player.state.remainingMoves = player.specs.speed;
        player.state.remainingActions = 1;
    }

    private endTurn(game: Game, playerId: string): void {
        if (!isPlayerInTurn(playerId, game)) return;

        this.turnManagers.get(game.id)?.endTurn();
    }

    private emitCurrentTurnMoves(game: Game): void {
        const currentTurnPlayerId = game.turnOrder[game.currentPlayerIndex];
        if (!currentTurnPlayerId) return;

        const currentTurnPlayer = findPlayerById(currentTurnPlayerId, game);
        if (!currentTurnPlayer) return;

        const socketId = this.playerService.getSocketIdFromPlayerId(game.id, currentTurnPlayerId);
        if (!socketId) return;

        const moves = computeReachableTiles(game, currentTurnPlayer);
        this.socketEmitService.emitMoves(socketId, { moves });
    }

    private async startTurn(game: Game): Promise<void> {
        if (!this.resetCurrentTurnResources(game)) return;

        await this.gameStoreService.updateGame(game);
        this.turnManagers.get(game.id)?.startTurn();
    }

    private assignStartingPositions(game: FullGame): void {
        const availablePositions = getStartingPositions(game.gameMap);
        const shuffledPositions = availablePositions.sort(() => Math.random() - RANDOMIZING_FACTOR);

        for (let i = 0; i < game.players.length; i++) {
            game.players[i].state.startingPoint = shuffledPositions[i];
            game.players[i].state.position = { ...shuffledPositions[i] };
            markVisitedTile(game, game.players[i], game.players[i].state.position);
        }

        for (let i = game.players.length; i < shuffledPositions.length; i++) {
            const p = shuffledPositions[i];
            delete game.gameMap.tiles[p.x][p.y].object;
        }
    }
}
