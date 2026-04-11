import {
    VIRTUAL_PLAYER_INTER_ACTION_DELAY_MS,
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

        while (this.isExecutionCurrent(gameId, executionToken)) {
            const turnState = await this.resolveVirtualTurnState(gameId, playerId);
            if (!turnState) {
                break;
            }

            if (!activePlan || shouldRebuildVirtualTurnPlan({ plan: activePlan, game: turnState.game, player: turnState.player })) {
                activePlan = buildVirtualTurnPlan(turnState.game, turnState.player);
            }

            const command = peekVirtualTurnPlanCommand(activePlan);
            if (!command) {
                this.emitVirtualEndTurn(gameId, playerId);
                break;
            }

            if (command.type === VirtualActionType.EndTurn) {
                consumeVirtualTurnPlanCommand(activePlan, command);
                this.emitVirtualEndTurn(gameId, playerId);
                break;
            }

            const shouldEndTurn = await this.virtualPlayerActionService.execute(turnState.game, turnState.player, command);
            consumeVirtualTurnPlanCommand(activePlan, command);
            if (shouldEndTurn) {
                this.emitVirtualEndTurn(gameId, playerId);
                break;
            }

            await this.waitFor(VIRTUAL_PLAYER_INTER_ACTION_DELAY_MS, abortSignal);
        }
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
}
