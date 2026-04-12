import {
    VIRTUAL_PLAYER_ICE_OSCILLATION_HISTORY_LENGTH,
    VIRTUAL_PLAYER_INTER_ACTION_DELAY_MAX_MS,
    VIRTUAL_PLAYER_INTER_ACTION_DELAY_MIN_MS,
    VIRTUAL_PLAYER_PRE_TURN_THINK_DELAY_MAX_MS,
    VIRTUAL_PLAYER_PRE_TURN_THINK_DELAY_MIN_MS,
} from '@app/constants/virtual-player.constants';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { VirtualActionType } from '@app/enum/virtual-action-type.enum';
import { InternalEndTurnPayload } from '@app/model/schema/events/domain-event-payloads.interface';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { VirtualPlayerActionService } from '@app/services/game/virtual-player/virtual-player-action.service';
import { AbortError } from '@app/utils/errors/abort-error';
import { emitAsyncWithErrorHandling } from '@app/utils/event-emitter.utils';
import { findPlayerById } from '@app/utils/game/game-player-query.utils';
import { shouldRebuildVirtualTurnPlan } from '@app/utils/game/virtual-player/virtual-player-turn-plan-validation.utils';
import {
    VirtualTurnPlan,
    buildVirtualTurnPlan,
    consumeVirtualTurnPlanCommand,
    peekVirtualTurnPlanCommand,
} from '@app/utils/game/virtual-player/virtual-player-turn-plan.utils';
import { getRandomIntegerInclusive } from '@app/utils/random.utils';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { setTimeout as waitWithSignal } from 'node:timers/promises';

interface VirtualTurnExecutionContext {
    executionToken: symbol;
    abortController: AbortController;
}

interface VirtualTurnState {
    game: Game;
    player: Player;
}

interface AbortableDelayOptions {
    signal: AbortSignal;
}

@Injectable()
export class VirtualPlayerTurnService {
    private readonly logger = new Logger(VirtualPlayerTurnService.name);
    private readonly executionContextsByGame = new Map<string, VirtualTurnExecutionContext>();

    constructor(
        private readonly eventEmitter: EventEmitter2,
        private readonly gameStoreService: GameStoreService,
        private readonly virtualPlayerActionService: VirtualPlayerActionService,
    ) {}

    async executeVirtualTurn(gameId: string, playerId: string): Promise<void> {
        const executionContext = this.startExecution(gameId, playerId);
        const executionToken = executionContext.executionToken;
        const abortSignal = executionContext.abortController.signal;

        try {
            const thinkDelay = getRandomIntegerInclusive(VIRTUAL_PLAYER_PRE_TURN_THINK_DELAY_MIN_MS, VIRTUAL_PLAYER_PRE_TURN_THINK_DELAY_MAX_MS);
            await this.waitFor(thinkDelay, abortSignal);
            await this.processVirtualTurnLoop(gameId, playerId, executionToken, abortSignal);
        } catch (error) {
            if (this.isAbortError(error)) {
                return;
            }

            this.logger.warn(
                `Interruption du tour virtuel pour ${playerId} dans ${gameId}: ${error instanceof Error ? error.message : String(error)}`,
            );
        } finally {
            if (this.isExecutionCurrent(gameId, executionToken)) {
                this.executionContextsByGame.delete(gameId);
            }
        }
    }

    cancelVirtualTurnExecution(gameId: string): void {
        const activeExecution = this.executionContextsByGame.get(gameId);
        if (!activeExecution) {
            return;
        }

        activeExecution.abortController.abort();
        this.executionContextsByGame.delete(gameId);
    }

    private startExecution(gameId: string, playerId: string): VirtualTurnExecutionContext {
        this.cancelVirtualTurnExecution(gameId);

        const executionContext: VirtualTurnExecutionContext = {
            executionToken: Symbol(playerId),
            abortController: new AbortController(),
        };
        this.executionContextsByGame.set(gameId, executionContext);
        return executionContext;
    }

    private async processVirtualTurnLoop(gameId: string, playerId: string, executionToken: symbol, abortSignal: AbortSignal): Promise<void> {
        let activePlan: VirtualTurnPlan | null = null;
        const recentPositions: Coordinate[] = [];

        while (this.isExecutionCurrent(gameId, executionToken)) {
            const turnState = await this.resolveVirtualTurnState(gameId, playerId);
            if (!turnState) {
                break;
            }

            const playerState = turnState.player.state;
            this.recordPositionSnapshot(recentPositions, playerState.position);
            activePlan = this.resolveActivePlan(activePlan, turnState);

            const command = this.resolveNextCommand(activePlan, gameId, playerId);
            if (!command) {
                break;
            }

            if (this.shouldStopForIceOscillation({ commandType: command.type, recentPositions, game: turnState.game, gameId, playerId })) {
                break;
            }

            const shouldEndTurn = await this.executeAndConsumeCommand(activePlan, command, turnState, recentPositions);
            if (shouldEndTurn) {
                this.emitVirtualEndTurn(gameId, playerId);
                break;
            }

            const interActionDelay = getRandomIntegerInclusive(VIRTUAL_PLAYER_INTER_ACTION_DELAY_MIN_MS, VIRTUAL_PLAYER_INTER_ACTION_DELAY_MAX_MS);
            await this.waitFor(interActionDelay, abortSignal);
        }
    }

    private resolveActivePlan(activePlan: VirtualTurnPlan | null, turnState: VirtualTurnState): VirtualTurnPlan {
        if (!activePlan || shouldRebuildVirtualTurnPlan({ plan: activePlan, game: turnState.game, player: turnState.player })) {
            return buildVirtualTurnPlan(turnState.game, turnState.player);
        }

        return activePlan;
    }

    private resolveNextCommand(activePlan: VirtualTurnPlan, gameId: string, playerId: string): ReturnType<typeof peekVirtualTurnPlanCommand> {
        const command = peekVirtualTurnPlanCommand(activePlan);
        if (!command) {
            this.emitVirtualEndTurn(gameId, playerId);
            return null;
        }

        if (command.type === VirtualActionType.EndTurn) {
            consumeVirtualTurnPlanCommand(activePlan, command);
            this.emitVirtualEndTurn(gameId, playerId);
            return null;
        }

        return command;
    }

    private shouldStopForIceOscillation(params: {
        commandType: VirtualActionType;
        recentPositions: Coordinate[];
        game: Game;
        gameId: string;
        playerId: string;
    }): boolean {
        const { commandType, recentPositions, game, gameId, playerId } = params;
        if (commandType !== VirtualActionType.Move || !this.isTwoTileIceOscillation(recentPositions, game)) {
            return false;
        }

        this.logger.warn(`Boucle de déplacement virtuel sur glace détectée dans ${gameId} pour ${playerId}. Fin du tour.`);
        this.emitVirtualEndTurn(gameId, playerId);
        return true;
    }

    private async executeAndConsumeCommand(
        activePlan: VirtualTurnPlan,
        command: NonNullable<ReturnType<typeof peekVirtualTurnPlanCommand>>,
        turnState: VirtualTurnState,
        recentPositions: Coordinate[],
    ): Promise<boolean> {
        if (command.type !== VirtualActionType.Move) {
            recentPositions.length = 0;
        }

        const shouldEndTurn = await this.virtualPlayerActionService.execute(turnState.game, turnState.player, command);
        consumeVirtualTurnPlanCommand(activePlan, command);
        return shouldEndTurn;
    }

    private async resolveVirtualTurnState(gameId: string, playerId: string): Promise<VirtualTurnState | null> {
        let game: Game;
        try {
            game = await this.gameStoreService.getGame(gameId);
        } catch (error) {
            this.logger.error(`[VirtualPlayerTurnService] Failed to retrieve game ${gameId}:`, error);
            return null;
        }

        const currentTurnPlayerId = game.turnOrder[game.currentPlayerIndex];
        if (currentTurnPlayerId !== playerId) {
            return null;
        }

        const player = findPlayerById(playerId, game);
        if (!player || !player.isVirtual || player.state.hasLeftGame) {
            return null;
        }

        return { game, player };
    }

    private isExecutionCurrent(gameId: string, executionToken: symbol): boolean {
        const activeExecution = this.executionContextsByGame.get(gameId);
        return activeExecution?.executionToken === executionToken;
    }

    private isAbortError(error: unknown): boolean {
        return error instanceof AbortError;
    }

    private emitVirtualEndTurn(gameId: string, playerId: string): void {
        const endTurnPayload: InternalEndTurnPayload = {
            gameId,
            playerId,
            socketId: '',
        };
        emitAsyncWithErrorHandling(this.eventEmitter, this.logger, DomainEvents.EndTurn, endTurnPayload);
    }

    private async waitFor(delayMs: number, abortSignal: AbortSignal): Promise<void> {
        const delayOptions: AbortableDelayOptions = { signal: abortSignal };
        try {
            await waitWithSignal(delayMs, undefined, delayOptions);
        } catch (error) {
            if (abortSignal.aborted) {
                throw new AbortError();
            }

            throw error;
        }
    }

    private recordPositionSnapshot(recentPositions: Coordinate[], position: Coordinate | null | undefined): void {
        if (!position) {
            recentPositions.length = 0;
            return;
        }

        recentPositions.push({ x: position.x, y: position.y });
        if (recentPositions.length > VIRTUAL_PLAYER_ICE_OSCILLATION_HISTORY_LENGTH) {
            recentPositions.shift();
        }
    }

    private isTwoTileIceOscillation(recentPositions: Coordinate[], game: Game): boolean {
        if (recentPositions.length < VIRTUAL_PLAYER_ICE_OSCILLATION_HISTORY_LENGTH) {
            return false;
        }

        const recentOscillationWindow = recentPositions.slice(-VIRTUAL_PLAYER_ICE_OSCILLATION_HISTORY_LENGTH);
        const firstPosition = recentOscillationWindow[0];
        const secondPosition = recentOscillationWindow[1];
        if (this.areCoordinatesEqual(firstPosition, secondPosition)) {
            return false;
        }

        const isAlternatingWindow = recentOscillationWindow.every((position, index) =>
            this.areCoordinatesEqual(position, index % 2 === 0 ? firstPosition : secondPosition),
        );
        if (!isAlternatingWindow) {
            return false;
        }

        return this.isIceTile(game, firstPosition) && this.isIceTile(game, secondPosition);
    }

    private isIceTile(game: Game, coordinate: Coordinate): boolean {
        const mapTiles = game.gameMap.tiles;
        const mapRow = mapTiles[coordinate.x];
        const tile = mapRow?.[coordinate.y];
        return tile?.terrainType === MapTerrainType.Ice;
    }

    private areCoordinatesEqual(first: Coordinate, second: Coordinate): boolean {
        return first.x === second.x && first.y === second.y;
    }
}
