import {
    InternalEndTurnPayload,
    InternalFlagTransferRequestPayload,
    InternalFlagTransferResponsePayload,
    InternalGiveUpPayload,
    InternalPauseTurnPayload,
    InternalResumeTurnPayload,
    InternalSanctuaryInteractionPayload,
    InternalSetDebugModePayload,
    InternalTeleportPayload,
} from '@app/common/interfaces/events/domain-event-payloads.interface';
import { ON_EVENT_OPTIONS } from '@app/constants/event.constants';
import { PLAYER_GAVE_UP_MESSAGE } from '@app/constants/game-page.constants';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { FullGame } from '@app/game/interfaces/full-game.interface';
import { PlayerActionPayloadDto, PlayerMovePayloadDto } from '@app/model/dto/socket/socket-game-action.payload.dto';
import { StartGamePayloadDto } from '@app/model/dto/socket/socket-game-start.payload.dto';
import { GameCtfWinService } from '@app/services/game/ctf/game-ctf-win.service';
import { GameCtfService } from '@app/services/game/ctf/game-ctf.service';
import { GameJoinService } from '@app/services/game/join/game-join.service';
import { GameMovementService } from '@app/services/game/movement/game-movement.service';
import { GameSanctuaryService } from '@app/services/game/sanctuary/game-sanctuary.service';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { hasGameAlreadyEnded } from '@app/services/game/store/helpers/game-store-state.helper';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { TurnLifecycleService } from '@app/services/turn/turn-life-cycle/turn-life-cycle.service';
import { assignStartingPositionsForGame, assignTeamsForGameMode } from '@app/utils/game/game-logic-startup.utils';
import { computeReachableTiles } from '@app/utils/game/game-movement-reachability.utils';
import { findPlayerById, isPlayerInTurn } from '@app/utils/game/game-player-query.utils';
import { ensurePlayerTrackedStatsInitialized, ensureRuntimeStatsInitialized } from '@app/utils/game/game-stats-tracker.utils';
import { hasUsableAction } from '@app/utils/game/game-turn-action.utils';
import { hasGameAlreadyEnded } from '@app/services/game/store/helpers/game-store-state.helper';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter/dist/decorators/on-event.decorator';

// AI Declaration: Some of the player leave state bugs were debugged and fixed with the help of AI.
// AI Declaration: Service was refactored and broken down into TurnLifecycleService with AI

@Injectable()
export class GameLogicService {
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
        private readonly gameCtfService: GameCtfService,
        private readonly gameCtfWinService: GameCtfWinService,
        private readonly gameJoinService: GameJoinService,
        private readonly turnLifecycleService: TurnLifecycleService,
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
        assignTeamsForGameMode(game);

        assignStartingPositionsForGame(game);
        for (const player of game.players) {
            player.state.remainingHealth = player.specs.health;
        }

        await this.gameStoreService.updateGame(game);
        await this.gameJoinService.waitForAllPlayersGameJoined(data.gameId, game);

        await this.turnLifecycleService.initTimer(data.gameId);

        this.socketEmitService.emitGameStarted(data.gameId);
        this.gameJoinService.cleanupGameJoin(data.gameId);

        await this.turnLifecycleService.startTurn(game);
    }

    @OnEvent(DomainEvents.PlayerMove, ON_EVENT_OPTIONS)
    async playerMove(data: PlayerMovePayloadDto): Promise<void> {
        const result = await this.gameMovementService.handlePlayerMove(data);
        if (!result) return;

        if (await this.gameCtfWinService.resolveFlagReturnWin(result.game, result.playerId)) {
            return;
        }

        if (result.shouldEndTurn) {
            this.turnLifecycleService.endTurn(result.game, result.playerId);
        }
    }

    @OnEvent(DomainEvents.EndTurn, ON_EVENT_OPTIONS)
    async handleEndTurn(data: InternalEndTurnPayload): Promise<void> {
        const game = await this.gameStoreService.getGame(data.gameId);
        const requesterInfo = this.playerService.getPlayerAndGameFromSocketId(data.socketId);

        if (!requesterInfo) {
            // requesterInfo is absent for virtual players, who have no socket session
            const player = game?.players.find((candidate) => candidate.id === data.playerId);
            if (!player?.isVirtual) return;
            this.handleVirtualSystemEndTurn(game, data.playerId);
            return;
        }
        if (requesterInfo.gameId !== data.gameId) return;

        if (isPlayerInTurn(requesterInfo.playerId, game)) {
            this.turnLifecycleService.endTurn(game, requesterInfo.playerId);
            return;
        }

        this.handleDebugHostForcedEndTurn(game, requesterInfo.playerId);
    }

    private handleVirtualSystemEndTurn(game: Game, playerId: string): void {
        const virtualPlayer = findPlayerById(playerId, game);
        if (!virtualPlayer || !virtualPlayer.isVirtual) return;
        if (!isPlayerInTurn(virtualPlayer.id, game)) return;

        this.turnLifecycleService.endTurn(game, virtualPlayer.id);
    }

    private handleDebugHostForcedEndTurn(game: Game, requesterPlayerId: string): void {
        if (!game.debugMode) return;

        const requester = findPlayerById(requesterPlayerId, game);
        if (!requester || !requester.isHost) return;

        const currentPlayerId = game.turnOrder[game.currentPlayerIndex];
        if (currentPlayerId) this.turnLifecycleService.endTurn(game, currentPlayerId);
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

        if (leavingPlayer?.state.hasFlag && leavingPlayer.state.position) {
            this.gameCtfService.dropFlag(game, leavingPlayer.state.position, leavingPlayer.name, { cause: 'abandon' });
        }

        this.socketEmitService.emitClosedGameRoom(socketId, game.id, { reason: PLAYER_GAVE_UP_MESSAGE });
        await this.gameStoreService.removePlayerFromGame(data.gameId, data.playerId, socketId);

        if (this.gameCtfWinService.cancelGameIfTeamEliminated(game)) {
            return;
        }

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
        this.turnLifecycleService.cleanup(data.gameId);
        this.gameStoreService.clearFinishedGame(data.gameId);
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
            this.emitGiveUpLog(game.id, leavingPlayer.name);
        }

        if (wasCurrentPlayer) {
            game.currentPlayerIndex = game.currentPlayerIndex % game.turnOrder.length;
            await this.gameStoreService.updateGame(game);
            this.turnLifecycleService.endTurnTimer(data.gameId);
            return;
        }

        this.turnLifecycleService.emitCurrentTurnMoves(game);
    }

    private async handleAlreadyRemovedGiveUp(data: InternalGiveUpPayload): Promise<void> {
        let game: FullGame | null;
        try {
            game = await this.gameStoreService.getFullGame(data.gameId);
        } catch {
            game = null;
        }
        if (!game) return;

        if (hasGameAlreadyEnded(game)) {
            return;
        }

        const leavingPlayer = findPlayerById(data.playerId, game);
        if (leavingPlayer) {
            this.emitGiveUpLog(game.id, leavingPlayer.name);
        }

        if (this.gameCtfWinService.cancelGameIfTeamEliminated(game)) {
            return;
        }

        if (data.wasCurrentPlayer) {
            this.turnLifecycleService.endTurnTimer(data.gameId);
            return;
        }

        this.turnLifecycleService.emitCurrentTurnMoves(game);
    }

    private emitGiveUpLog(gameId: string, playerName: string): void {
        this.socketEmitService.emitLog(gameId, {
            log: {
                text: `${playerName} a abandonné la partie.`,
                playersInvolved: [playerName],
                time: new Date().toISOString(),
            },
        });
    }

    @OnEvent(DomainEvents.Teleport, ON_EVENT_OPTIONS)
    async teleport(data: InternalTeleportPayload): Promise<void> {
        const result = await this.gameMovementService.handleTeleport(data);
        if (!result) return;
        if (result.shouldEndTurn) {
            this.turnLifecycleService.endTurn(result.game, result.playerId);
        }
    }

    @OnEvent(DomainEvents.DoorToggle, ON_EVENT_OPTIONS)
    async toggleDoor(data: PlayerActionPayloadDto): Promise<void> {
        const result = await this.gameMovementService.toggleDoor(data);
        if (!result) return;
        if (result.shouldEndTurn) {
            this.turnLifecycleService.endTurn(result.game, result.playerId);
        }
    }

    @OnEvent(DomainEvents.SanctuaryInteract, ON_EVENT_OPTIONS)
    async handleSanctuaryInteraction(data: InternalSanctuaryInteractionPayload): Promise<void> {
        await this.gameSanctuaryService.handleSanctuaryInteraction(data);
    }

    @OnEvent(DomainEvents.SetDebugMode, ON_EVENT_OPTIONS)
    async setDebugMode(data: InternalSetDebugModePayload): Promise<void> {
        const game = await this.gameStoreService.getFullGame(data.gameId);
        const socketPlayerInfo = this.playerService.getPlayerAndGameFromSocketId(data.socketId);
        if (!socketPlayerInfo || socketPlayerInfo.gameId !== data.gameId) return;

        const player = findPlayerById(socketPlayerInfo.playerId, game);
        if (!player || !player.isHost) return;

        game.debugMode = data.debugMode;
        await this.gameStoreService.updateGame({ id: data.gameId, debugMode: data.debugMode });
        this.socketEmitService.emitDebugInfo(data.gameId, { isDebugActive: game.debugMode });
        this.socketEmitService.emitLog(data.gameId, {
            log: {
                text: `${player.name} a ${game.debugMode ? 'activé' : 'désactivé'} le mode de débogage.`,
                playersInvolved: [player.name],
                time: new Date().toISOString(),
            },
        });
    }

    @OnEvent(DomainEvents.FlagTransferRequest, ON_EVENT_OPTIONS)
    async handleFlagTransferRequest(data: InternalFlagTransferRequestPayload): Promise<void> {
        const requesterInfo = this.playerService.getPlayerAndGameFromSocketId(data.socketId);
        if (!requesterInfo || requesterInfo.gameId !== data.gameId) return;

        const game = await this.gameStoreService.getFullGame(data.gameId);
        const initiator = findPlayerById(requesterInfo.playerId, game);
        if (!initiator) return;

        const hasUpdatedTransferState = this.gameCtfService.initiateTransfer(game, initiator.name, data.targetPlayerName);
        if (!hasUpdatedTransferState) return;

        const pendingTransfer = game.pendingFlagTransfer;
        if (!pendingTransfer) {
            return;
        }

        const transferTarget = game.players.find((player) => player.name === pendingTransfer.targetName && !player.state.hasLeftGame);
        if (transferTarget?.isVirtual) {
            const hasAcceptedTransfer = this.gameCtfService.resolveTransferResponse(game, transferTarget.name, true);
            if (!hasAcceptedTransfer) {
                return;
            }

            await this.gameStoreService.updateGame(game);

            const transferWinnerCandidate = this.gameCtfWinService.resolveTransferWinnerCandidate(game, pendingTransfer);
            if (!transferWinnerCandidate) {
                return;
            }

            await this.gameCtfWinService.resolveFlagReturnWin(game, transferWinnerCandidate.id);
            return;
        }

        await this.gameStoreService.updateGame(game);
    }

    @OnEvent(DomainEvents.FlagTransferResponse, ON_EVENT_OPTIONS)
    async handleFlagTransferResponse(data: InternalFlagTransferResponsePayload): Promise<void> {
        const responderInfo = this.playerService.getPlayerAndGameFromSocketId(data.socketId);
        if (!responderInfo || responderInfo.gameId !== data.gameId) return;

        const game = await this.gameStoreService.getFullGame(data.gameId);
        const pendingTransfer = game.pendingFlagTransfer ?? null;
        const responder = findPlayerById(responderInfo.playerId, game);
        if (!responder) return;

        const hasUpdatedTransferState = this.gameCtfService.resolveTransferResponse(game, responder.name, data.accepted);
        if (!hasUpdatedTransferState) return;

        await this.gameStoreService.updateGame(game);
        if (!data.accepted || !pendingTransfer) return;

        const transferWinnerCandidate = this.gameCtfWinService.resolveTransferWinnerCandidate(game, pendingTransfer);
        if (!transferWinnerCandidate) return;

        await this.gameCtfWinService.resolveFlagReturnWin(game, transferWinnerCandidate.id);

        const initiator = game.players.find((player) => player.name === pendingTransfer.initiatorName);
        if (this.shouldEndTurnAfterFlagTransfer(game, initiator)) {
            this.turnLifecycleService.endTurn(game, initiator.id);
        }
    }

    private shouldEndTurnAfterFlagTransfer(game: Game, initiator: Player): boolean {
        if (!initiator) return false;
        const availableMoves = computeReachableTiles(game, initiator);
        if (availableMoves.length > 0) return false;
        if (hasUsableAction(game, initiator)) return false;
        return true;
    }

    @OnEvent(DomainEvents.PauseTurn, ON_EVENT_OPTIONS)
    pauseTurnHandler(data: InternalPauseTurnPayload): void {
        this.turnLifecycleService.pause(data.gameId);
    }

    @OnEvent(DomainEvents.ResumeTurn, ON_EVENT_OPTIONS)
    resumeTurnHandler(data: InternalResumeTurnPayload): void {
        this.turnLifecycleService.resume(data.gameId);
    }
}
