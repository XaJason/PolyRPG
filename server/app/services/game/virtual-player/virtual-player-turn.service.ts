import { InternalEndTurnPayload } from '@app/common/interfaces/events/domain-event-payloads.interface';
import {
    VIRTUAL_PLAYER_INTER_ACTION_DELAY_MAX_MS,
    VIRTUAL_PLAYER_INTER_ACTION_DELAY_MIN_MS,
    VIRTUAL_PLAYER_MOVEMENT_OSCILLATION_HISTORY_LENGTH,
    VIRTUAL_PLAYER_PRE_TURN_THINK_DELAY_MAX_MS,
    VIRTUAL_PLAYER_PRE_TURN_THINK_DELAY_MIN_MS,
} from '@app/constants/virtual-player.constants';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { VirtualActionType } from '@app/enum/virtual-action-type.enum';
import type { VirtualObjective } from '@app/game/interfaces/virtual-player/virtual-player-objective.interface';
import type { VirtualTurnPlan } from '@app/game/interfaces/virtual-player/virtual-player-turn-plan.interface';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { VirtualPlayerActionService } from '@app/services/game/virtual-player/virtual-player-action.service';
import { AbortError } from '@app/utils/errors/abort-error';
import { emitAsyncWithErrorHandling } from '@app/utils/event-emitter.utils';
import { findPlayerById } from '@app/utils/game/game-player-query.utils';
import {
    areCoordinatesEqual,
    isReverseMoveProgressive,
    isTwoTileOscillation,
    resolveNextPosition,
} from '@app/utils/game/virtual-player/virtual-player-turn-cycle.utils';
import { shouldRebuildVirtualTurnPlan } from '@app/utils/game/virtual-player/virtual-player-turn-plan-validation.utils';
import {
    buildVirtualTurnPlan,
    consumeVirtualTurnPlanCommand,
    peekVirtualTurnPlanCommand,
} from '@app/utils/game/virtual-player/virtual-player-turn-plan.utils';
import { getRandomIntegerInclusive } from '@app/utils/random.utils';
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

interface MovementOscillationStopContext {
    commandType: VirtualActionType;
    recentPositions: Coordinate[];
    gameId: string;
    playerId: string;
}

interface ReverseMoveStopContext {
    command: NonNullable<ReturnType<typeof peekVirtualTurnPlanCommand>>;
    recentPositions: Coordinate[];
    game: Game;
    player: Player;
    objective: VirtualObjective;
    gameId: string;
    playerId: string;
}

interface PreExecutionStopContext {
    command: NonNullable<ReturnType<typeof peekVirtualTurnPlanCommand>>;
    recentPositions: Coordinate[];
    turnState: VirtualTurnState;
    objective: VirtualObjective;
    gameId: string;
    playerId: string;
}

interface ProcessVirtualTurnLoopContext {
    gameId: string;
    playerId: string;
    executionToken: symbol;
    abortSignal: AbortSignal;
}

interface ExecuteAndConsumeCommandContext {
    activePlan: VirtualTurnPlan;
    command: NonNullable<ReturnType<typeof peekVirtualTurnPlanCommand>>;
    turnState: VirtualTurnState;
    recentPositions: Coordinate[];
}

const PREVIOUS_POSITION_OFFSET = 2;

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
            await this.processVirtualTurnLoop({ gameId, playerId, executionToken, abortSignal });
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

    private async processVirtualTurnLoop(context: ProcessVirtualTurnLoopContext): Promise<void> {
        const { gameId, playerId, executionToken, abortSignal } = context;
        let activePlan: VirtualTurnPlan | null = null;
        const recentPositions: Coordinate[] = [];

        while (this.isExecutionCurrent(gameId, executionToken)) {
            const turnState = await this.resolveVirtualTurnState(gameId, playerId);
            if (!turnState) break;

            const playerState = turnState.player.state;
            this.recordPositionSnapshot(recentPositions, playerState.position);
            activePlan = this.resolveActivePlan(activePlan, turnState);

            const command = this.resolveNextCommand(activePlan, gameId, playerId);
            if (!command) break;
            if (this.shouldStopBeforeCommandExecution({ command, recentPositions, turnState, objective: activePlan.objective, gameId, playerId })) {
                break;
            }

            const shouldEndTurn = await this.executeAndConsumeCommand({
                activePlan,
                command,
                turnState,
                recentPositions,
            });
            if (shouldEndTurn) {
                this.emitVirtualEndTurn(gameId, playerId);
                break;
            }

            const interActionDelay = getRandomIntegerInclusive(VIRTUAL_PLAYER_INTER_ACTION_DELAY_MIN_MS, VIRTUAL_PLAYER_INTER_ACTION_DELAY_MAX_MS);
            await this.waitFor(interActionDelay, abortSignal);
        }
    }

    private shouldStopBeforeCommandExecution(context: PreExecutionStopContext): boolean {
        if (
            this.shouldStopForNonProgressReverseMove({
                command: context.command,
                recentPositions: context.recentPositions,
                game: context.turnState.game,
                player: context.turnState.player,
                objective: context.objective,
                gameId: context.gameId,
                playerId: context.playerId,
            })
        ) {
            return true;
        }

        return this.shouldStopForMovementOscillation({
            commandType: context.command.type,
            recentPositions: context.recentPositions,
            gameId: context.gameId,
            playerId: context.playerId,
        });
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

    private shouldStopForMovementOscillation(context: MovementOscillationStopContext): boolean {
        const { commandType, recentPositions, gameId, playerId } = context;
        if (commandType !== VirtualActionType.Move || !isTwoTileOscillation(recentPositions, VIRTUAL_PLAYER_MOVEMENT_OSCILLATION_HISTORY_LENGTH)) {
            return false;
        }

        this.logger.warn(`Boucle de déplacement virtuel détectée dans ${gameId} pour ${playerId}. Fin du tour.`);
        this.emitVirtualEndTurn(gameId, playerId);
        return true;
    }

    private shouldStopForNonProgressReverseMove(context: ReverseMoveStopContext): boolean {
        const { command, recentPositions, player, game, objective, gameId, playerId } = context;
        if (command.type !== VirtualActionType.Move || player.state.remainingActions > 0 || !player.state.position) {
            return false;
        }

        const previousPosition = recentPositions.at(-PREVIOUS_POSITION_OFFSET);
        if (!previousPosition) {
            return false;
        }

        const nextPosition = resolveNextPosition(player.state.position, command.direction);
        if (!areCoordinatesEqual(nextPosition, previousPosition)) {
            return false;
        }

        if (
            isReverseMoveProgressive({
                game,
                player,
                objective,
                currentPosition: player.state.position,
                nextPosition,
            })
        ) {
            return false;
        }

        this.logger.warn(`Mouvement inverse non pertinent détecté dans ${gameId} pour ${playerId}. Fin du tour.`);
        this.emitVirtualEndTurn(gameId, playerId);
        return true;
    }

    private async executeAndConsumeCommand(context: ExecuteAndConsumeCommandContext): Promise<boolean> {
        const { activePlan, command, turnState, recentPositions } = context;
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
        if (recentPositions.length > VIRTUAL_PLAYER_MOVEMENT_OSCILLATION_HISTORY_LENGTH) {
            recentPositions.shift();
        }
    }
}
