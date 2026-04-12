import { DisconnectMidFightPayload, InternalPauseTurnPayload } from '@app/common/interfaces/events/domain-event-payloads.interface';
import { ON_EVENT_OPTIONS } from '@app/constants/event.constants';
import { BATTLES_WON_VICTORY_THRESHOLD } from '@app/constants/game-logic.constants';
import { VIRTUAL_PLAYER_COMBAT_TURN_DELAY_MAX_MS, VIRTUAL_PLAYER_COMBAT_TURN_DELAY_MIN_MS } from '@app/constants/virtual-player.constants';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { FullGame } from '@app/game/interfaces/full-game.interface';
import { CombatOutcomeHooks, CombatVictoryHook } from '@app/game/interfaces/game-combat-outcome-hooks.interface';
import { PostureSelectionContext } from '@app/game/interfaces/posture-selection-context.interface';
import { PlayerActionPayloadDto } from '@app/model/dto/socket/socket-game-action.payload.dto';
import { GameCombatOutcomeService } from '@app/services/game/combat/game-combat-outcome.service';
import { GameCtfService } from '@app/services/game/ctf/game-ctf.service';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { WinnerService } from '@app/services/game/winner/winner.service';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { emitAsyncWithErrorHandlingAndWait } from '@app/utils/event-emitter.utils';
import { emitCombatStartLog, emitPrivateCombatRoundLogs } from '@app/utils/game/game-combat-emission.utils';
import { applyCombatRoundResults, getCombatInfo } from '@app/utils/game/game-combat-info.utils';
import { cannotAttack, resolveTargetPlayer } from '@app/utils/game/game-combat-targeting.utils';
import { applyVirtualPostures } from '@app/utils/game/game-combat-virtual-posture.utils';
import { findPlayerById } from '@app/utils/game/game-player-query.utils';
import { getRandomIntegerInclusive } from '@app/utils/random.utils';
import { MILLISECONDS_PER_SECOND, POSTURE_SELECTION_TIMEOUT_DELAY } from '@common/common.constants';
import { GameType } from '@common/enum/game-type.enum';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { ChoosePosturePayload } from '@common/interface/socket-emit-payloads.interface';
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { OnEvent } from '@nestjs/event-emitter/dist/decorators/on-event.decorator';
import { setTimeout as waitWithTimeout } from 'node:timers/promises';

@Injectable()
export class GameCombatService {
    private readonly logger = new Logger(GameCombatService.name);
    private readonly postureSelectionContexts = new Map<string, PostureSelectionContext>();
    private readonly combatOutcomeHooks: CombatOutcomeHooks = {
        dropFlagIfNeeded: (player, game, dropOrigin) => this.dropFlagIfNeeded(player, game, dropOrigin),
        checkAndHandleVictory: (player, game) => this.checkAndHandleVictory(player, game),
    };
    private readonly combatVictoryHook: CombatVictoryHook = {
        checkAndHandleVictory: (player, game) => this.checkAndHandleVictory(player, game),
    };
    // eslint-disable-next-line max-params -- Handles combat including game-ending victory
    constructor(
        private readonly gameStoreService: GameStoreService,
        private readonly socketEmitService: SocketEmitService,
        private readonly eventEmitter: EventEmitter2,
        private readonly winnerService: WinnerService,
        private readonly playerService: PlayerService,
        private readonly gameCtfService: GameCtfService,
        private readonly gameCombatOutcomeService: GameCombatOutcomeService,
    ) {}
    @OnEvent(DomainEvents.PlayerAttack, ON_EVENT_OPTIONS)
    async playerAttack(data: PlayerActionPayloadDto): Promise<void> {
        const game = await this.gameStoreService.getFullGame(data.gameId);
        const attacker = findPlayerById(data.playerId, game);

        if (cannotAttack(attacker, data.playerId, game)) return;

        const targetPlayer = resolveTargetPlayer(attacker, data.direction, game);
        if (!targetPlayer) return;

        await this.setupFight(game, attacker.id, targetPlayer.id);
        emitCombatStartLog(this.socketEmitService, game.id, attacker, targetPlayer);

        await this.runCombatRounds(data, game, attacker, targetPlayer);
        await this.handleCombatOutcome(attacker, targetPlayer, game);

        this.socketEmitService.emitCombatEnded(game.id);
        this.socketEmitService.emitPlayerAttacked(game.id, { players: game.players });
    }

    private async runCombatRounds(data: PlayerActionPayloadDto, game: Game, attacker: Player, targetPlayer: Player): Promise<void> {
        while (attacker.state.remainingHealth > 0 && targetPlayer.state.remainingHealth > 0) {
            const context = this.postureSelectionContexts.get(game.id);
            if (!context) break;

            context.attackerPosture = null;
            context.attackedPosture = null;

            await this.waitForPosturesOrTimeout(data.gameId);
            if (await this.handleForfeit(data.gameId, game)) return;

            const currentContext = this.postureSelectionContexts.get(game.id);
            if (!currentContext) break;

            const currentGame = await this.gameStoreService.getFullGame(data.gameId);
            const combatInfo = getCombatInfo(attacker, targetPlayer, currentContext, currentGame);
            applyCombatRoundResults(attacker, targetPlayer, combatInfo);
            this.socketEmitService.emitCombatInfo(data.gameId, { combatInfo, players: currentGame.players });
            emitPrivateCombatRoundLogs({
                socketEmitService: this.socketEmitService,
                playerService: this.playerService,
                gameId: data.gameId,
                attacker,
                targetPlayer,
                combatInfo,
            });
            currentContext.round++;
        }

        this.postureSelectionContexts.delete(game.id);
    }

    @OnEvent(DomainEvents.ChoosePosture, ON_EVENT_OPTIONS)
    choosePosture(data: ChoosePosturePayload): void {
        const context = this.postureSelectionContexts.get(data.gameId);
        if (!context) return;

        if (data.playerId === context.playersInCombat[0]) {
            context.attackerPosture = data.posture;
        } else {
            context.attackedPosture = data.posture;
        }
        if (context.attackerPosture != null && context.attackedPosture != null) {
            context.resolve?.();
        }
    }

    @OnEvent(DomainEvents.DisconnectMidFight, ON_EVENT_OPTIONS)
    handleDisconnectMidFight(payload: DisconnectMidFightPayload): void {
        const context = this.postureSelectionContexts.get(payload.gameId);
        if (!context) return;
        if (!context.playersInCombat.includes(payload.playerId)) return;

        const opponentId = context.playersInCombat.find((id) => id !== payload.playerId);
        context.forfeitWinnerId = opponentId;
        context.resolve?.();
    }
    private async handleForfeit(gameId: string, game: Game): Promise<boolean> {
        const context = this.postureSelectionContexts.get(gameId);
        if (!context) return true;
        if (!context.forfeitWinnerId) return false;

        this.postureSelectionContexts.delete(game.id);
        await this.gameCombatOutcomeService.resolveForfeitOutcome({
            gameId,
            game,
            forfeitWinnerId: context.forfeitWinnerId,
            playersInCombat: context.playersInCombat,
            hooks: this.combatVictoryHook,
        });
        return true;
    }

    private waitForPosturesOrTimeout(gameId: string): Promise<void> {
        return new Promise<void>((resolve) => {
            const context = this.postureSelectionContexts.get(gameId);
            if (!context) {
                resolve();
                return;
            }

            const interval = this.startCombatCountdown(gameId, context);
            context.resolve = this.createRoundResolver(interval, resolve);
            this.scheduleVirtualPostureResolution(gameId, context);

            this.resolvePosturesIfReady(context);
        });
    }

    private createRoundResolver(interval: ReturnType<typeof setInterval>, resolve: () => void): () => void {
        return () => {
            clearInterval(interval);
            resolve();
        };
    }

    private startCombatCountdown(gameId: string, context: PostureSelectionContext): ReturnType<typeof setInterval> {
        this.socketEmitService.emitCombatNextRound(gameId);
        let remaining = POSTURE_SELECTION_TIMEOUT_DELAY;
        const socketIds = this.resolveCombatCountdownSocketIds(gameId, context);

        return setInterval(() => {
            this.socketEmitService.emitCombatCountdownInfo(socketIds, { countdown: remaining });
            if (--remaining < 0) {
                context.resolve?.();
            }
        }, MILLISECONDS_PER_SECOND);
    }

    private resolveCombatCountdownSocketIds(gameId: string, context: PostureSelectionContext): string[] {
        return [
            this.playerService.getSocketIdFromPlayerId(gameId, context.playersInCombat[0]),
            this.playerService.getSocketIdFromPlayerId(gameId, context.playersInCombat[1]),
        ].filter((socketId): socketId is string => Boolean(socketId));
    }

    private scheduleVirtualPostureResolution(gameId: string, context: PostureSelectionContext): void {
        void this.gameStoreService
            .getGame(gameId)
            .then((game) => this.prepareVirtualPostureResolution(gameId, context, game))
            .catch((error) => this.logCombatRoundPreparationWarning(gameId, error));
    }

    private async prepareVirtualPostureResolution(gameId: string, context: PostureSelectionContext, game: Game): Promise<void> {
        await this.applyVirtualCombatDelayIfNeeded(context, game);
        if (!this.isContextStillActive(gameId, context)) {
            return;
        }

        applyVirtualPostures(game, context);
        this.resolvePosturesIfReady(context);
    }

    private async applyVirtualCombatDelayIfNeeded(context: PostureSelectionContext, game: Game): Promise<void> {
        if (!this.isFullyVirtualCombat(context, game)) {
            return;
        }

        const combatTurnDelay = getRandomIntegerInclusive(VIRTUAL_PLAYER_COMBAT_TURN_DELAY_MIN_MS, VIRTUAL_PLAYER_COMBAT_TURN_DELAY_MAX_MS);
        await waitWithTimeout(combatTurnDelay);
    }

    private isContextStillActive(gameId: string, context: PostureSelectionContext): boolean {
        return this.postureSelectionContexts.get(gameId) === context;
    }

    private logCombatRoundPreparationWarning(gameId: string, error: unknown): void {
        this.logger.warn(`Impossible de préparer le tour de combat pour ${gameId}: ${error instanceof Error ? error.message : String(error)}`);
    }

    private isFullyVirtualCombat(context: PostureSelectionContext, game: Game): boolean {
        const [attackerId, targetPlayerId] = context.playersInCombat;
        const attacker = findPlayerById(attackerId, game);
        const targetPlayer = findPlayerById(targetPlayerId, game);
        return Boolean(attacker?.isVirtual && targetPlayer?.isVirtual);
    }

    private resolvePosturesIfReady(context: PostureSelectionContext): void {
        if (context.attackerPosture != null && context.attackedPosture != null) context.resolve?.();
    }

    private async setupFight(game: Game, attackerId: string, attackedId: string): Promise<void> {
        if (!this.postureSelectionContexts.has(game.id)) {
            this.postureSelectionContexts.set(game.id, {
                playersInCombat: [attackerId, attackedId],
                attackerPosture: null,
                attackedPosture: null,
                resolve: null,
                round: 1,
            });
        }
        await this.emitInternalPauseTurn(game.id);

        const attacker = findPlayerById(attackerId, game);
        const targetPlayer = findPlayerById(attackedId, game);
        if (!attacker || !targetPlayer) return;

        attacker.state.remainingActions--;
        this.socketEmitService.emitCombatInitialized(game.id, { playersInCombat: [attacker, targetPlayer] });
    }

    private async handleCombatOutcome(attacker: Player, targetPlayer: Player, game: Game): Promise<void> {
        await this.gameCombatOutcomeService.resolveCombatOutcome({
            attacker,
            targetPlayer,
            game,
            hooks: this.combatOutcomeHooks,
        });
    }

    private dropFlagIfNeeded(player: Player, game: Game, dropOrigin?: Player['state']['position']): void {
        const origin = dropOrigin ?? player.state.position;
        if (!player.state.hasFlag || !origin) return;

        this.gameCtfService.dropFlag(game, origin, player.name, { cause: 'combat', excludeDroppedPlayerFromOccupancy: false });
    }

    private checkAndHandleVictory(player: Player, game: Game): boolean {
        if (game.gameMap.gameType === GameType.Classic && player.state.numberOfBattlesWon >= BATTLES_WON_VICTORY_THRESHOLD) {
            const fullGame = game as FullGame;
            this.winnerService.handleGameOver(fullGame, [player.id]);
            return true;
        }
        return false;
    }

    private async emitInternalPauseTurn(gameId: string): Promise<void> {
        await emitAsyncWithErrorHandlingAndWait(this.eventEmitter, this.logger, DomainEvents.PauseTurn, { gameId } as InternalPauseTurnPayload);
    }
}
