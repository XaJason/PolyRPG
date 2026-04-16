import { InternalEndTurnPayload, InternalResumeTurnPayload } from '@app/common/interfaces/events/domain-event-payloads.interface';
import { buildCombatLossMessage, COMBAT_ADVERSARY_LEFT_MESSAGE, COMBAT_TIE_MESSAGE, COMBAT_WIN_MESSAGE } from '@app/constants/game-combat.constants';
import { BATTLES_WON_VICTORY_THRESHOLD } from '@app/constants/game-logic.constants';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { CombatOutcomeHooks, CombatVictoryHook } from '@app/game/interfaces/game-combat-outcome-hooks.interface';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { emitAsyncWithErrorHandling } from '@app/utils/event-emitter.utils';
import { emitCombatResultLogs, emitGameOverLog } from '@app/utils/game/game-combat-emission.utils';
import { respawnPlayer } from '@app/utils/game/game-combat-respawn.utils';
import { computeReachableTiles } from '@app/utils/game/game-movement-reachability.utils';
import { findPlayerById, isPlayerInTurn } from '@app/utils/game/game-player-query.utils';
import { hasUsableAction } from '@app/utils/game/game-turn-action.utils';
import { GameType } from '@common/enum/game-type.enum';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';

interface ForfeitResolutionContext {
    gameId: string;
    game: Game;
    forfeitWinnerId: string;
    playersInCombat: string[];
    hooks: CombatVictoryHook;
}

interface CombatResolutionContext {
    attacker: Player;
    targetPlayer: Player;
    game: Game;
    hooks: CombatOutcomeHooks;
}

interface CombatResultNotificationContext {
    game: Game;
    winner?: Player;
    loser?: Player;
    tie?: [Player, Player];
}

@Injectable()
export class GameCombatOutcomeService {
    private readonly logger = new Logger(GameCombatOutcomeService.name);

    constructor(
        private readonly gameStoreService: GameStoreService,
        private readonly socketEmitService: SocketEmitService,
        private readonly playerService: PlayerService,
        private readonly eventEmitter: EventEmitter2,
    ) {}

    async resolveForfeitOutcome(context: ForfeitResolutionContext): Promise<void> {
        this.socketEmitService.emitCombatEnded(context.gameId);
        this.emitForfeitWinnerNotification(context.gameId, context.forfeitWinnerId);

        const winner = findPlayerById(context.forfeitWinnerId, context.game);
        if (!winner) {
            return;
        }

        const loserName = this.applyForfeitStats(context.game, context.playersInCombat, winner, context.hooks);
        await this.gameStoreService.updateGame(context.game);
        this.emitForfeitOutcomeLogs(context.gameId, context.game, winner, loserName);
        this.advanceTurnAfterForfeit(context.gameId, winner, context.game);
    }

    async resolveCombatOutcome(context: CombatResolutionContext): Promise<void> {
        if (context.targetPlayer.state.remainingHealth <= 0 && context.attacker.state.remainingHealth > 0) {
            await this.resolveAttackerVictoryOutcome(context);
            return;
        }

        if (context.attacker.state.remainingHealth <= 0 && context.targetPlayer.state.remainingHealth > 0) {
            await this.resolveTargetVictoryOutcome(context);
            return;
        }

        if (context.attacker.state.remainingHealth <= 0 && context.targetPlayer.state.remainingHealth <= 0) {
            await this.resolveTieOutcome(context);
            return;
        }

        this.resumeOrEndTurnForCurrentPlayer(context.game, context.attacker);
    }

    private emitForfeitWinnerNotification(gameId: string, winnerId: string): void {
        const winnerSocketId = this.playerService.getSocketIdFromPlayerId(gameId, winnerId);
        if (!winnerSocketId) {
            return;
        }

        this.socketEmitService.emitCombatFinalResults(winnerSocketId, { message: COMBAT_ADVERSARY_LEFT_MESSAGE });
    }

    private applyForfeitStats(game: Game, playersInCombat: string[], winner: Player, hooks: CombatVictoryHook): string {
        winner.state.numberOfBattlesWon++;
        winner.stats.numberOfBattlesWon++;

        const loserId = playersInCombat.find((id) => id !== winner.id);
        if (!loserId) {
            hooks.checkAndHandleVictory(winner, game);
            return '';
        }

        const loser = game.players.find((player) => player.id === loserId);
        if (loser) {
            loser.stats.numberOfBattlesLost++;
        }

        hooks.checkAndHandleVictory(winner, game);
        return loser?.name ?? '';
    }

    private emitForfeitOutcomeLogs(gameId: string, game: Game, winner: Player, loserName: string): void {
        emitCombatResultLogs({
            socketEmitService: this.socketEmitService,
            gameId,
            attackerName: winner.name,
            defenderName: loserName,
            resultText: `${winner.name} gagne le combat (abandon de l'adversaire).`,
        });

        if (this.shouldEmitClassicGameOverLog(game, winner)) {
            emitGameOverLog(this.socketEmitService, game, winner);
        }
    }

    private advanceTurnAfterForfeit(gameId: string, winner: Player, game: Game): void {
        if (isPlayerInTurn(winner.id, game)) {
            this.resumeOrEndTurnForCurrentPlayer(game, winner);
            return;
        }

        this.emitInternalEndTurn(gameId, winner.id);
    }

    private async resolveAttackerVictoryOutcome(context: CombatResolutionContext): Promise<void> {
        await this.handleAttackerVictory(context);
        await this.sendCombatResultNotification({
            game: context.game,
            winner: context.attacker,
            loser: context.targetPlayer,
        });

        emitCombatResultLogs({
            socketEmitService: this.socketEmitService,
            gameId: context.game.id,
            attackerName: context.attacker.name,
            defenderName: context.targetPlayer.name,
            resultText: `${context.attacker.name} gagne le combat contre ${context.targetPlayer.name}.`,
        });

        if (this.shouldEmitClassicGameOverLog(context.game, context.attacker)) {
            emitGameOverLog(this.socketEmitService, context.game, context.attacker);
        }
    }

    private async resolveTargetVictoryOutcome(context: CombatResolutionContext): Promise<void> {
        await this.handleTargetVictory(context);
        await this.sendCombatResultNotification({
            game: context.game,
            winner: context.targetPlayer,
            loser: context.attacker,
        });

        emitCombatResultLogs({
            socketEmitService: this.socketEmitService,
            gameId: context.game.id,
            attackerName: context.targetPlayer.name,
            defenderName: context.attacker.name,
            resultText: `${context.targetPlayer.name} gagne le combat contre ${context.attacker.name}.`,
        });

        if (this.shouldEmitClassicGameOverLog(context.game, context.targetPlayer)) {
            emitGameOverLog(this.socketEmitService, context.game, context.targetPlayer);
        }
    }

    private async resolveTieOutcome(context: CombatResolutionContext): Promise<void> {
        await this.handleBothDead(context);
        await this.sendCombatResultNotification({
            game: context.game,
            tie: [context.attacker, context.targetPlayer],
        });

        emitCombatResultLogs({
            socketEmitService: this.socketEmitService,
            gameId: context.game.id,
            attackerName: context.attacker.name,
            defenderName: context.targetPlayer.name,
            resultText: 'Le combat se termine en égalité.',
        });
    }

    private async sendCombatResultNotification(context: CombatResultNotificationContext): Promise<void> {
        if (context.tie) {
            for (const player of context.tie) {
                this.emitCombatFinalResultsToPlayer(context.game, player, COMBAT_TIE_MESSAGE);
            }
            return;
        }

        if (context.winner && context.loser) {
            this.emitCombatFinalResultsToPlayer(context.game, context.winner, COMBAT_WIN_MESSAGE);
            this.emitCombatFinalResultsToPlayer(context.game, context.loser, buildCombatLossMessage(context.winner.name));
        }
    }

    private emitCombatFinalResultsToPlayer(game: Game, player: Player, message: string): void {
        const socketId = this.playerService.getSocketIdFromPlayerId(game.id, player.id);
        if (!socketId) {
            return;
        }

        this.socketEmitService.emitCombatFinalResults(socketId, { message });
    }

    private async handleAttackerVictory(context: CombatResolutionContext): Promise<void> {
        context.attacker.state.numberOfBattlesWon++;
        context.attacker.stats.numberOfBattlesWon++;
        context.attacker.stats.numberOfBattles++;
        context.targetPlayer.stats.numberOfBattlesLost++;
        context.targetPlayer.stats.numberOfBattles++;

        const targetDefeatPosition = context.targetPlayer.state.position;
        respawnPlayer(context.targetPlayer, context.game);
        context.hooks.dropFlagIfNeeded(context.targetPlayer, context.game, targetDefeatPosition);
        await this.gameStoreService.updateGame(context.game);

        if (context.hooks.checkAndHandleVictory(context.attacker, context.game)) {
            return;
        }

        const newMoves = computeReachableTiles(context.game, context.attacker);
        const socketId = this.playerService.getSocketIdFromPlayerId(context.game.id, context.attacker.id);
        if (socketId) {
            this.socketEmitService.emitMoves(socketId, { moves: newMoves });
        }

        this.resumeOrEndTurnForCurrentPlayer(context.game, context.attacker, newMoves);
    }

    private async handleTargetVictory(context: CombatResolutionContext): Promise<void> {
        context.targetPlayer.state.numberOfBattlesWon++;
        context.targetPlayer.stats.numberOfBattlesWon++;
        context.targetPlayer.stats.numberOfBattles++;
        context.attacker.stats.numberOfBattlesLost++;
        context.attacker.stats.numberOfBattles++;

        const attackerDefeatPosition = context.attacker.state.position;
        respawnPlayer(context.attacker, context.game);
        context.hooks.dropFlagIfNeeded(context.attacker, context.game, attackerDefeatPosition);
        await this.gameStoreService.updateGame(context.game);

        if (context.hooks.checkAndHandleVictory(context.targetPlayer, context.game)) {
            return;
        }

        this.emitInternalEndTurn(context.game.id, context.attacker.id);
    }

    private async handleBothDead(context: CombatResolutionContext): Promise<void> {
        context.attacker.stats.numberOfBattles++;
        context.targetPlayer.stats.numberOfBattles++;
        const attackerDefeatPosition = context.attacker.state.position;
        const targetDefeatPosition = context.targetPlayer.state.position;

        respawnPlayer(context.attacker, context.game);
        respawnPlayer(context.targetPlayer, context.game);
        context.hooks.dropFlagIfNeeded(context.attacker, context.game, attackerDefeatPosition);
        context.hooks.dropFlagIfNeeded(context.targetPlayer, context.game, targetDefeatPosition);

        await this.gameStoreService.updateGame(context.game);
        this.emitInternalEndTurn(context.game.id, context.attacker.id);
    }

    private emitInternalEndTurn(gameId: string, playerId: string): void {
        const socketId = this.playerService.getSocketIdFromPlayerId(gameId, playerId);
        const endTurnPayload: InternalEndTurnPayload = {
            gameId,
            playerId,
            socketId: socketId ?? '',
        };
        emitAsyncWithErrorHandling(this.eventEmitter, this.logger, DomainEvents.EndTurn, endTurnPayload);
    }

    private emitInternalResumeTurn(gameId: string): void {
        const resumePayload: InternalResumeTurnPayload = { gameId };
        emitAsyncWithErrorHandling(this.eventEmitter, this.logger, DomainEvents.ResumeTurn, resumePayload);
    }

    private resumeOrEndTurnForCurrentPlayer(game: Game, player: Player, reachableTiles = computeReachableTiles(game, player)): void {
        if (reachableTiles.length === 0 && !hasUsableAction(game, player)) {
            this.emitInternalEndTurn(game.id, player.id);
            return;
        }

        this.emitInternalResumeTurn(game.id);
    }

    private shouldEmitClassicGameOverLog(game: Game, winner: Player): boolean {
        return game.gameMap.gameType === GameType.Classic && winner.state.numberOfBattlesWon >= BATTLES_WON_VICTORY_THRESHOLD;
    }
}
