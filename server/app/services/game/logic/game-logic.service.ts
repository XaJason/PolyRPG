import { ON_EVENT_OPTIONS } from '@app/constants/event.constants';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { PlayerActionPayloadDto, PlayerMovePayloadDto } from '@app/model/dto/socket/socket-game-action.payload.dto';
import { StartGamePayloadDto } from '@app/model/dto/socket/socket-game-start.payload.dto';
import {
    InternalEndTurnPayload,
    InternalGiveUpPayload,
    InternalPauseTurnPayload,
    InternalResumeTurnPayload,
    InternalSanctuaryInteractionPayload,
    InternalSetDebugModePayload,
    InternalTeleportPayload,
} from '@app/model/schema/events/domain-event-payloads.interface';
import { GameJoinService } from '@app/services/game/join/game-join.service';
import { GameMovementService } from '@app/services/game/movement/game-movement.service';
import { GameCombatService } from '@app/services/game/combat/game-combat.service';
import { GameSanctuaryService } from '@app/services/game/sanctuary/game-sanctuary.service';
import { findPlayerById, isPlayerInTurn } from '@app/services/game/shared/game-player-query.utils';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter/dist/decorators/on-event.decorator';
import { FullGame } from '@app/model/schema/full-game.interface';
import { TurnTimeService } from '@app/services/turn/turn-time/turn-time.service';
import { TurnLifecycleService } from '@app/services/turn/turn-life-cycle/turn-life-cycle.service';
import { getStartingPositions } from '@app/services/game/shared/game-movement.utils';
import { RANDOMIZING_FACTOR } from '@common/constants';
import { markVisitedTile } from '@app/services/game/stats/game-stats-tracker.utils';

// AI Declaration: Some of the player leave state bugs were debugged and fixed with the help of AI.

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
        private readonly gameJoinService: GameJoinService,
        private readonly gameCombatService: GameCombatService,
        private readonly turnLifecycleService: TurnLifecycleService,
    ) {}

    @OnEvent(DomainEvents.StartGame, ON_EVENT_OPTIONS)
    async startGame(data: StartGamePayloadDto): Promise<void> {
        const game = await this.gameStoreService.getFullGame(data.gameId);

        game.isStarted = true;
        game.startedAtMs = Date.now();

        this.assignStartingPositions(game);

        for (const player of game.players) {
            player.state.remainingHealth = player.specs.health;
        }

        await this.gameStoreService.updateGame(game);
        await this.gameJoinService.waitForAllPlayersGameJoined(data.gameId, game);

        const timer = new TurnTimeService(data.gameId, this.socketEmitService);

        this.turnLifecycleService.registerTurnManager(data.gameId, timer);

        timer.phase$.subscribe((phase) => {
            void this.turnLifecycleService.handleTurnPhase(phase, data.gameId).catch((error) => {
                const trace = error instanceof Error ? error.stack : undefined;
                this.logger.error(`Turn phase error ${data.gameId}`, trace);
                this.turnLifecycleService.cleanup(data.gameId);
            });
        });

        this.socketEmitService.emitGameStarted(data.gameId);
        this.gameJoinService.cleanupGameJoin(data.gameId);

        await this.turnLifecycleService.startTurn(game);
    }

    @OnEvent(DomainEvents.PlayerMove, ON_EVENT_OPTIONS)
    async playerMove(data: PlayerMovePayloadDto): Promise<void> {
        const result = await this.gameMovementService.handlePlayerMove(data);
        if (result?.shouldEndTurn) {
            this.turnLifecycleService.endTurn(result.game, result.playerId);
        }
    }

    @OnEvent(DomainEvents.EndTurn, ON_EVENT_OPTIONS)
    async handleEndTurn(data: InternalEndTurnPayload): Promise<void> {
        const game = await this.gameStoreService.getGame(data.gameId);
        const requester = this.playerService.getPlayerAndGameFromSocketId(data.socketId);
        if (!requester || requester.gameId !== data.gameId) return;

        if (isPlayerInTurn(requester.playerId, game)) {
            this.turnLifecycleService.endTurn(game, requester.playerId);
        }
    }

    @OnEvent(DomainEvents.GiveUp, ON_EVENT_OPTIONS)
    async giveUp(data: InternalGiveUpPayload): Promise<void> {
        this.gameCombatService.handleGiveUpMidFight(data.gameId, data.playerId);

        const game = await this.gameStoreService.getFullGame(data.gameId);
        const wasCurrent = game.turnOrder[game.currentPlayerIndex] === data.playerId;

        const socketId = this.playerService.getSocketIdFromPlayerId(data.gameId, data.playerId);

        if (!socketId) return; // keep your original safety

        await this.gameStoreService.removePlayerFromGame(data.gameId, data.playerId, socketId);

        if (game.turnOrder.length <= 1) {
            this.turnLifecycleService.cleanup(data.gameId);
            this.socketEmitService.emitGameCancelled(data.gameId);
            return;
        }

        this.socketEmitService.emitPlayerLeft(data.gameId, {
            leavingPlayerId: data.playerId,
        });

        if (wasCurrent) {
            this.turnLifecycleService.endTurn(game, data.playerId);
        } else {
            this.turnLifecycleService.emitCurrentTurnMoves(game);
        }
    }

    @OnEvent(DomainEvents.Teleport, ON_EVENT_OPTIONS)
    teleport(data: InternalTeleportPayload) {
        return this.gameMovementService.handleTeleport(data);
    }

    @OnEvent(DomainEvents.DoorToggle, ON_EVENT_OPTIONS)
    toggleDoor(data: PlayerActionPayloadDto) {
        return this.gameMovementService.toggleDoor(data);
    }

    @OnEvent(DomainEvents.SanctuaryInteract, ON_EVENT_OPTIONS)
    sanctuary(data: InternalSanctuaryInteractionPayload) {
        return this.gameSanctuaryService.handleSanctuaryInteraction(data);
    }

    @OnEvent(DomainEvents.SetDebugMode, ON_EVENT_OPTIONS)
    async setDebugMode(data: InternalSetDebugModePayload): Promise<void> {
        const game = await this.gameStoreService.getGame(data.gameId);
        const playerInfo = this.playerService.getPlayerAndGameFromSocketId(data.socketId);

        if (!playerInfo || playerInfo.gameId !== data.gameId) return;

        const player = findPlayerById(playerInfo.playerId, game);
        if (!player?.isHost) return;

        game.debugMode = data.debugMode;
        await this.gameStoreService.updateGame(game);

        this.socketEmitService.emitDebugInfo(data.gameId, {
            isDebugActive: game.debugMode,
        });
    }

    @OnEvent(DomainEvents.PauseTurn, ON_EVENT_OPTIONS)
    pauseTurn(data: InternalPauseTurnPayload) {
        this.turnLifecycleService.pause(data.gameId);
    }

    @OnEvent(DomainEvents.ResumeTurn, ON_EVENT_OPTIONS)
    resumeTurn(data: InternalResumeTurnPayload) {
        this.turnLifecycleService.resume(data.gameId);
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
