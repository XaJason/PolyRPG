import { ON_EVENT_OPTIONS } from '@app/constants/event.constants';
import { PLAYER_GAVE_UP_MESSAGE } from '@app/constants/game-page.constants';
import { CTF_TEAM_ELIMINATED_CANCELLED_MESSAGE } from '@app/constants/game-store.errors.constants';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { PlayerActionPayloadDto, PlayerMovePayloadDto } from '@app/model/dto/socket/socket-game-action.payload.dto';
import { StartGamePayloadDto } from '@app/model/dto/socket/socket-game-start.payload.dto';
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
} from '@app/model/schema/events/domain-event-payloads.interface';
import { FullGame } from '@app/model/schema/full-game.interface';
import { GameCtfService } from '@app/services/game/ctf/game-ctf.service';
import { GameJoinService } from '@app/services/game/join/game-join.service';
import { GameMovementService } from '@app/services/game/movement/game-movement.service';
import { GameSanctuaryService } from '@app/services/game/sanctuary/game-sanctuary.service';
import { getStartingPositions } from '@app/services/game/shared/game-movement.utils';
import { findPlayerById, isPlayerInTurn } from '@app/services/game/shared/game-player-query.utils';
import {
    ensurePlayerTrackedStatsInitialized,
    ensureRuntimeStatsInitialized,
    markVisitedTile,
} from '@app/services/game/stats/game-stats-tracker.utils';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { WinnerService } from '@app/services/game/winner/winner.service';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { TurnLifecycleService } from '@app/services/turn/turn-life-cycle/turn-life-cycle.service';
import { RANDOMIZING_FACTOR } from '@common/constants';
import { GameType } from '@common/enum/game-type.enum';
import { Game, PendingFlagTransfer } from '@common/interface/game.interface';
import { Player, TeamNumber } from '@common/interface/player.interface';
import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter/dist/decorators/on-event.decorator';

// AI Declaration: Some of the player leave state bugs were debugged and fixed with the help of AI.
// AI Declaration: Service was refactored and broken down into TurnLifecycleService with AI

@Injectable()
export class GameLogicService {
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
        private readonly gameCtfService: GameCtfService,
        private readonly gameJoinService: GameJoinService,
        private readonly turnLifecycleService: TurnLifecycleService,
        private readonly winnerService: WinnerService,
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
        this.assignTeamsForGameMode(game);

        this.assignStartingPositions(game);
        for (const player of game.players) {
            player.state.remainingHealth = player.specs.health;
        }

        await this.gameStoreService.updateGame(game);
        await this.gameJoinService.waitForAllPlayersGameJoined(data.gameId, game);

        this.turnLifecycleService.initTimer(data.gameId);

        this.socketEmitService.emitGameStarted(data.gameId);
        this.gameJoinService.cleanupGameJoin(data.gameId);

        await this.turnLifecycleService.startTurn(game);
    }

    @OnEvent(DomainEvents.PlayerMove, ON_EVENT_OPTIONS)
    async playerMove(data: PlayerMovePayloadDto): Promise<void> {
        const result = await this.gameMovementService.handlePlayerMove(data);
        if (!result) return;

        if (this.resolveCtfFlagReturnWin(result.game, result.playerId)) {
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

        if (!requesterInfo) return;
        if (requesterInfo.gameId !== data.gameId) return;

        if (isPlayerInTurn(requesterInfo.playerId, game)) {
            this.turnLifecycleService.endTurn(game, requesterInfo.playerId);
            return;
        }

        if (!game.debugMode) return;

        const requester = findPlayerById(requesterInfo.playerId, game);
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
            this.gameCtfService.dropFlag(game, leavingPlayer.state.position, leavingPlayer.name, 'abandon');
        }

        this.socketEmitService.emitClosedGameRoom(socketId, game.id, { reason: PLAYER_GAVE_UP_MESSAGE });
        await this.gameStoreService.removePlayerFromGame(data.gameId, data.playerId, socketId);

        if (this.cancelCtfGameIfTeamEliminated(game)) {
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

        if (this.cancelCtfGameIfTeamEliminated(game)) {
            return;
        }

        if (data.wasCurrentPlayer) {
            this.turnLifecycleService.endTurnTimer(data.gameId);
            return;
        }

        this.turnLifecycleService.emitCurrentTurnMoves(game);
    }

    @OnEvent(DomainEvents.Teleport, ON_EVENT_OPTIONS)
    async teleport(data: InternalTeleportPayload): Promise<void> {
        await this.gameMovementService.handleTeleport(data);

        const game = await this.gameStoreService.getGame(data.gameId);
        this.resolveCtfFlagReturnWin(game, data.playerId);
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
        this.socketEmitService.emitDebugInfo(data.gameId, { isDebugActive: game.debugMode });
        this.socketEmitService.emitLog(data.gameId, {
            log: {
                text: `${player.name} a ${game.debugMode ? 'activé' : 'désactivé'} le mode de débogage.`,
                playersInvolved: [player.name],
                time: new Date().toISOString(),
            },
        });
    }

    @OnEvent(DomainEvents.RequestFlagTransfer, ON_EVENT_OPTIONS)
    async handleRequestFlagTransfer(data: InternalFlagTransferRequestPayload): Promise<void> {
        const requesterInfo = this.playerService.getPlayerAndGameFromSocketId(data.socketId);
        if (!requesterInfo || requesterInfo.gameId !== data.gameId) return;

        const game = await this.gameStoreService.getFullGame(data.gameId);
        const initiator = findPlayerById(requesterInfo.playerId, game);
        if (!initiator) return;

        const hasUpdatedTransferState = this.gameCtfService.initiateTransfer(game, initiator.name, data.targetPlayerName);
        if (!hasUpdatedTransferState) return;

        await this.gameStoreService.updateGame(game);
    }

    @OnEvent(DomainEvents.RespondFlagTransfer, ON_EVENT_OPTIONS)
    async handleRespondFlagTransfer(data: InternalFlagTransferResponsePayload): Promise<void> {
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

        const transferWinnerCandidate = this.resolveTransferWinnerCandidate(game, pendingTransfer);
        if (!transferWinnerCandidate) return;

        this.resolveCtfFlagReturnWin(game, transferWinnerCandidate.id);
    }

    @OnEvent(DomainEvents.PauseTurn, ON_EVENT_OPTIONS)
    pauseTurnHandler(data: InternalPauseTurnPayload): void {
        this.turnLifecycleService.pause(data.gameId);
    }

    @OnEvent(DomainEvents.ResumeTurn, ON_EVENT_OPTIONS)
    resumeTurnHandler(data: InternalResumeTurnPayload): void {
        this.turnLifecycleService.resume(data.gameId);
    }

    private cleanupGame(gameId: string): void {
        this.turnLifecycleService.cleanup(gameId);
        this.gameJoinService.cleanupGameJoin(gameId);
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

    // AI Declaration: Assign random teams generated with the help of AI
    private assignTeamsForGameMode(game: FullGame): void {
        if (game.gameMap.gameType !== GameType.Ctf) {
            game.players.forEach((player) => {
                delete player.team;
            });
            return;
        }

        const shuffledPlayers = [...game.players].sort(() => Math.random() - RANDOMIZING_FACTOR);
        const half = shuffledPlayers.length / 2;

        shuffledPlayers.forEach((player, index) => {
            const team: TeamNumber = index < half ? 0 : 1;
            player.team = team;
        });
    }

    private resolveCtfFlagReturnWin(game: Game, playerId: string): boolean {
        if (game.gameMap.gameType !== GameType.Ctf) {
            return false;
        }

        const player = findPlayerById(playerId, game);
        if (!player) {
            return false;
        }

        const position = player.state.position;
        const startingPoint = player.state.startingPoint;
        if (!player.state.hasFlag || !position || !startingPoint) {
            return false;
        }

        const isAtStartingPoint = position.x === startingPoint.x && position.y === startingPoint.y;
        if (!isAtStartingPoint) {
            return false;
        }

        const winnerPlayerIds = this.determineCtfWinnerIds(game, player);

        const fullGame = game as FullGame;
        this.winnerService.handleGameOver(fullGame, winnerPlayerIds);
        this.cleanupGame(game.id);
        return true;
    }

    private determineCtfWinnerIds(game: Game, player: Player): string[] {
        if (typeof player.team === 'undefined') {
            return [player.id];
        }

        const winners = this.getWinningTeamPlayers(game, player.team);
        if (winners.length === 0) {
            return [player.id];
        }

        return winners.map((winner) => winner.id);
    }

    private resolveTransferWinnerCandidate(game: Game, pendingTransfer: PendingFlagTransfer): Player | null {
        const winnerName = pendingTransfer.direction === 'offer' ? pendingTransfer.targetName : pendingTransfer.initiatorName;
        return game.players.find((player) => player.name === winnerName && player.state.hasLeftGame !== true) ?? null;
    }

    private getWinningTeamPlayers(game: Game, team?: TeamNumber): Player[] {
        if (team === undefined) {
            return [findPlayerById(game.turnOrder[game.currentPlayerIndex], game)].filter((player): player is Player => !!player);
        }

        return game.players.filter((player) => player.team === team && player.state.hasLeftGame !== true);
    }

    private cancelCtfGameIfTeamEliminated(game: Game): boolean {
        if (!game.isStarted || game.gameMap.gameType !== GameType.Ctf) {
            return false;
        }

        const activePlayers = game.players.filter((player) => player.state.hasLeftGame !== true);
        const hasTeamZeroPlayer = activePlayers.some((player) => player.team === 0);
        const hasTeamOnePlayer = activePlayers.some((player) => player.team === 1);

        if (hasTeamZeroPlayer && hasTeamOnePlayer) {
            return false;
        }

        for (const player of activePlayers) {
            const socketId = this.playerService.getSocketIdFromPlayerId(game.id, player.id);
            if (!socketId) {
                continue;
            }
            this.socketEmitService.emitClosedGameRoom(socketId, game.id, {
                reason: CTF_TEAM_ELIMINATED_CANCELLED_MESSAGE,
            });
        }

        this.socketEmitService.emitGameCancelled(game.id);
        this.gameStoreService.clearFinishedGame(game.id);
        this.cleanupGame(game.id);
        return true;
    }
}
