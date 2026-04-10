import { ON_EVENT_OPTIONS } from '@app/constants/event.constants';
import { buildCombatLossMessage, COMBAT_ADVERSARY_LEFT_MESSAGE, COMBAT_TIE_MESSAGE, COMBAT_WIN_MESSAGE } from '@app/constants/game-combat.constants';
import { BATTLES_WON_VICTORY_THRESHOLD } from '@app/constants/game-logic.constants';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { PlayerActionPayloadDto } from '@app/model/dto/socket/socket-game-action.payload.dto';
import {
    DisconnectMidFightPayload,
    InternalEndTurnPayload,
    InternalPauseTurnPayload,
    InternalResumeTurnPayload,
} from '@app/model/schema/events/domain-event-payloads.interface';
import { FullGame } from '@app/model/schema/full-game.interface';
import { PostureSelectionContext } from '@app/model/schema/posture-selection-context.interface';
import { GameCtfService } from '@app/services/game/ctf/game-ctf.service';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { WinnerService } from '@app/services/game/winner/winner.service';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { emitAsyncWithErrorHandling } from '@app/utils/event-emitter.utils';
import { applyCombatRoundResults, getCombatInfo } from '@app/utils/game/game-combat-info.utils';
import { buildDetailedCombatLogs } from '@app/utils/game/game-combat-logs.utils';
import { respawnPlayer } from '@app/utils/game/game-combat-respawn.utils';
import { resolveCombatSocketIds } from '@app/utils/game/game-combat-socket.utils';
import { cannotAttack, resolveTargetPlayer } from '@app/utils/game/game-combat-targeting.utils';
import { applyVirtualPostures } from '@app/utils/game/game-combat-virtual-posture.utils';
import { computeReachableTiles } from '@app/utils/game/game-movement-reachability.utils';
import { findPlayerById, isPlayerInTurn } from '@app/utils/game/game-player-query.utils';
import { MILLISECONDS_PER_SECOND, POSTURE_SELECTION_TIMEOUT_DELAY } from '@common/constants';
import { GameType } from '@common/enum/game-type.enum';
import { Game } from '@common/interface/game.interface';
import { PlayerCombatInfo } from '@common/interface/player-combat-stats.interface';
import { Player } from '@common/interface/player.interface';
import { ChoosePosturePayload } from '@common/interface/socket-emit-payloads.interface';
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { OnEvent } from '@nestjs/event-emitter/dist/decorators/on-event.decorator';

@Injectable()
export class GameCombatService {
    private readonly logger = new Logger(GameCombatService.name);
    private readonly postureSelectionContexts = new Map<string, PostureSelectionContext>();
    // eslint-disable-next-line max-params -- Handles combat including game-ending victory
    constructor(
        private readonly gameStoreService: GameStoreService,
        private readonly socketEmitService: SocketEmitService,
        private readonly eventEmitter: EventEmitter2,
        private readonly winnerService: WinnerService,
        private readonly playerService: PlayerService,
        private readonly gameCtfService: GameCtfService,
    ) {}
    @OnEvent(DomainEvents.PlayerAttack, ON_EVENT_OPTIONS)
    async playerAttack(data: PlayerActionPayloadDto): Promise<void> {
        const game = await this.gameStoreService.getFullGame(data.gameId);
        const attacker = findPlayerById(data.playerId, game);

        if (cannotAttack(attacker, data.playerId, game)) return;

        const targetPlayer = resolveTargetPlayer(attacker, data.direction, game);
        if (!targetPlayer) return;

        this.setupFight(game, attacker.id, targetPlayer.id);
        this.emitCombatStartLog(game.id, attacker, targetPlayer);

        await this.runCombatRounds(data, game, attacker, targetPlayer);
        await this.handleCombatOutcome(attacker, targetPlayer, game);

        this.socketEmitService.emitCombatEnded(game.id);
        this.socketEmitService.emitPlayerAttacked(game.id, { players: game.players });
    }

    private async runCombatRounds(data: PlayerActionPayloadDto, game: FullGame, attacker: Player, targetPlayer: Player): Promise<void> {
        while (attacker.state.remainingHealth > 0 && targetPlayer.state.remainingHealth > 0) {
            const context = this.postureSelectionContexts.get(game.id);
            if (!context) break;

            context.attackerPosture = null;
            context.attackedPosture = null;

            await this.waitForPosturesOrTimeout(data.gameId);
            if (await this.handleForfeit(data.gameId, game)) return;

            const currentContext = this.postureSelectionContexts.get(game.id);
            if (!currentContext) break;

            const combatInfo = getCombatInfo(attacker, targetPlayer, currentContext, game);
            applyCombatRoundResults(attacker, targetPlayer, combatInfo);
            this.socketEmitService.emitCombatInfo(data.gameId, { combatInfo, players: game.players });
            this.emitPrivateCombatRoundLogs(data.gameId, attacker, targetPlayer, combatInfo);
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
        this.socketEmitService.emitCombatEnded(gameId);

        const winnerSocketId = this.playerService.getSocketIdFromPlayerId(gameId, context.forfeitWinnerId);
        if (winnerSocketId) this.socketEmitService.emitCombatFinalResults(winnerSocketId, { message: COMBAT_ADVERSARY_LEFT_MESSAGE });

        const winner = findPlayerById(context.forfeitWinnerId, game);
        if (!winner) return true;

        winner.state.numberOfBattlesWon++;
        winner.stats.numberOfBattlesWon++;

        const loser = game.players.find((p) => p.id === context.playersInCombat.find((id) => id !== context.forfeitWinnerId));
        if (loser) loser.stats.numberOfBattlesLost++;

        await this.gameStoreService.updateGame(game);
        this.checkAndHandleVictory(winner, game);

        this.emitCombatResultLogs(gameId, winner.name, loser?.name ?? '', `${winner.name} gagne le combat (abandon de l'adversaire).`);
        if (winner.state.numberOfBattlesWon >= BATTLES_WON_VICTORY_THRESHOLD) this.emitGameOverLog(game, winner);

        if (isPlayerInTurn(winner.id, game)) {
            this.emitInternalResumeTurn(gameId);
        } else {
            this.emitInternalEndTurn(gameId, winner.id);
        }

        return true;
    }
    private waitForPosturesOrTimeout(gameId: string): Promise<void> {
        return new Promise<void>((resolve) => {
            const context = this.postureSelectionContexts.get(gameId);
            if (!context) {
                resolve();
                return;
            }

            context.resolve = () => {
                clearInterval(interval);
                resolve();
            };

            this.socketEmitService.emitCombatNextRound(gameId);
            let remaining = POSTURE_SELECTION_TIMEOUT_DELAY;
            const socketIds = [
                this.playerService.getSocketIdFromPlayerId(gameId, context.playersInCombat[0]),
                this.playerService.getSocketIdFromPlayerId(gameId, context.playersInCombat[1]),
            ].filter((socketId): socketId is string => !!socketId);

            const interval = setInterval(() => {
                this.socketEmitService.emitCombatCountdownInfo(socketIds, { countdown: remaining });
                if (--remaining < 0) {
                    context.resolve?.();
                }
            }, MILLISECONDS_PER_SECOND);

            void this.gameStoreService.getGame(gameId).then((game) => {
                applyVirtualPostures(game, context);
                this.resolvePosturesIfReady(context);
            });

            this.resolvePosturesIfReady(context);
        });
    }

    private resolvePosturesIfReady(context: PostureSelectionContext): void {
        if (context.attackerPosture != null && context.attackedPosture != null) context.resolve?.();
    }

    private setupFight(game: Game, attackerId: string, attackedId: string): void {
        if (!this.postureSelectionContexts.has(game.id)) {
            this.postureSelectionContexts.set(game.id, {
                playersInCombat: [attackerId, attackedId],
                attackerPosture: null,
                attackedPosture: null,
                resolve: null,
                round: 1,
            });
        }
        this.emitInternalPauseTurn(game.id);

        const attacker = findPlayerById(attackerId, game);
        const targetPlayer = findPlayerById(attackedId, game);
        if (!attacker || !targetPlayer) return;

        attacker.state.remainingActions--;
        this.socketEmitService.emitCombatInitialized(game.id, { playersInCombat: [attacker, targetPlayer] });
    }

    private async handleCombatOutcome(attacker: Player, targetPlayer: Player, game: Game): Promise<void> {
        if (targetPlayer.state.remainingHealth <= 0 && attacker.state.remainingHealth > 0) {
            await this.handleAttackerVictory(attacker, targetPlayer, game);
            await this.sendCombatResultNotification(game, attacker, targetPlayer);
            this.emitCombatResultLogs(game.id, attacker.name, targetPlayer.name, `${attacker.name} gagne le combat contre ${targetPlayer.name}.`);
            if (attacker.state.numberOfBattlesWon >= BATTLES_WON_VICTORY_THRESHOLD) this.emitGameOverLog(game, attacker);
            return;
        }

        if (attacker.state.remainingHealth <= 0 && targetPlayer.state.remainingHealth > 0) {
            await this.handleTargetVictory(attacker, targetPlayer, game);
            await this.sendCombatResultNotification(game, targetPlayer, attacker);
            this.emitCombatResultLogs(game.id, targetPlayer.name, attacker.name, `${targetPlayer.name} gagne le combat contre ${attacker.name}.`);
            if (targetPlayer.state.numberOfBattlesWon >= BATTLES_WON_VICTORY_THRESHOLD) this.emitGameOverLog(game, targetPlayer);
            return;
        }

        if (attacker.state.remainingHealth <= 0 && targetPlayer.state.remainingHealth <= 0) {
            await this.handleBothDead(attacker, targetPlayer, game);
            await this.sendCombatResultNotification(game, undefined, undefined, [attacker, targetPlayer]);
            this.emitCombatResultLogs(game.id, attacker.name, targetPlayer.name, 'Le combat se termine en égalité.');
            return;
        }

        this.emitInternalResumeTurn(game.id);
    }
    private async sendCombatResultNotification(game: Game, winner?: Player, loser?: Player, tie?: [Player, Player]): Promise<void> {
        if (tie) {
            for (const player of tie) {
                this.emitCombatFinalResultsToPlayer(game, player, COMBAT_TIE_MESSAGE);
            }
            return;
        }

        if (winner && loser) {
            this.emitCombatFinalResultsToPlayer(game, winner, COMBAT_WIN_MESSAGE);
            this.emitCombatFinalResultsToPlayer(game, loser, buildCombatLossMessage(winner.name));
        }
    }
    private emitCombatFinalResultsToPlayer(game: Game, player: Player, message: string): void {
        const socketId = this.playerService.getSocketIdFromPlayerId(game.id, player.id);
        if (!socketId) return;

        this.socketEmitService.emitCombatFinalResults(socketId, { message });
    }

    private async handleAttackerVictory(attacker: Player, targetPlayer: Player, game: Game): Promise<void> {
        attacker.state.numberOfBattlesWon++;
        attacker.stats.numberOfBattlesWon++;
        targetPlayer.stats.numberOfBattlesLost++;
        const targetDefeatPosition = targetPlayer.state.position;
        respawnPlayer(targetPlayer, game);
        this.dropFlagIfNeeded(targetPlayer, game, targetDefeatPosition);
        await this.gameStoreService.updateGame(game);

        if (this.checkAndHandleVictory(attacker, game)) return;

        const newMoves = computeReachableTiles(game, attacker);
        const socketId = this.playerService.getSocketIdFromPlayerId(game.id, attacker.id);
        if (socketId) {
            this.socketEmitService.emitMoves(socketId, { moves: newMoves });
        }

        this.emitInternalResumeTurn(game.id);
    }

    private async handleTargetVictory(attacker: Player, targetPlayer: Player, game: Game): Promise<void> {
        targetPlayer.state.numberOfBattlesWon++;
        targetPlayer.stats.numberOfBattlesWon++;
        attacker.stats.numberOfBattlesLost++;
        const attackerDefeatPosition = attacker.state.position;
        respawnPlayer(attacker, game);
        this.dropFlagIfNeeded(attacker, game, attackerDefeatPosition);
        await this.gameStoreService.updateGame(game);

        if (this.checkAndHandleVictory(targetPlayer, game)) return;

        this.emitInternalEndTurn(game.id, attacker.id);
    }

    private async handleBothDead(attacker: Player, targetPlayer: Player, game: Game): Promise<void> {
        const [attackerDefeatPosition, targetDefeatPosition] = [attacker.state.position, targetPlayer.state.position];
        respawnPlayer(attacker, game);
        respawnPlayer(targetPlayer, game);
        this.dropFlagIfNeeded(attacker, game, attackerDefeatPosition);
        this.dropFlagIfNeeded(targetPlayer, game, targetDefeatPosition);
        await this.gameStoreService.updateGame(game);
        this.emitInternalEndTurn(game.id, attacker.id);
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

    private emitInternalEndTurn(gameId: string, playerId: string): void {
        const socketId = this.playerService.getSocketIdFromPlayerId(gameId, playerId);
        if (!socketId) {
            this.emitEndTurnEvent({ gameId, playerId, socketId: '' });
            return;
        }

        this.emitEndTurnEvent({ gameId, playerId, socketId });
    }

    private emitEndTurnEvent(payload: InternalEndTurnPayload): void {
        emitAsyncWithErrorHandling(this.eventEmitter, this.logger, DomainEvents.EndTurn, payload);
    }

    private emitInternalPauseTurn(gameId: string): void {
        emitAsyncWithErrorHandling(this.eventEmitter, this.logger, DomainEvents.PauseTurn, { gameId } as InternalPauseTurnPayload);
    }

    private emitInternalResumeTurn(gameId: string): void {
        emitAsyncWithErrorHandling(this.eventEmitter, this.logger, DomainEvents.ResumeTurn, { gameId } as InternalResumeTurnPayload);
    }

    private emitCombatStartLog(gameId: string, attacker: Player, targetPlayer: Player): void {
        this.socketEmitService.emitLog(gameId, {
            log: {
                text: `Début du combat entre ${attacker.name} et ${targetPlayer.name}.`,
                playersInvolved: [attacker.name, targetPlayer.name],
                time: new Date().toISOString(),
            },
        });
    }

    private emitCombatResultLogs(gameId: string, attackerName: string, defenderName: string, resultText: string): void {
        const playersInvolved = defenderName ? [attackerName, defenderName] : [attackerName];
        const time = new Date().toISOString();
        this.socketEmitService.emitLog(gameId, {
            log: {
                text: 'Fin du combat.',
                playersInvolved,
                time,
            },
        });
        this.socketEmitService.emitLog(gameId, {
            log: {
                text: `Résultat du combat: ${resultText}`,
                playersInvolved,
                time,
            },
        });
    }

    private emitGameOverLog(game: Game, winner: Player): void {
        const activePlayerNames = game.players.filter((currentPlayer) => !currentPlayer.state.hasLeftGame).map((currentPlayer) => currentPlayer.name);
        const text = `Fin de partie! Vainqueur: ${winner.name}. Joueurs actifs: ${activePlayerNames.join(', ')}`;
        this.socketEmitService.emitLog(game.id, {
            log: {
                text,
                playersInvolved: activePlayerNames,
                time: new Date().toISOString(),
            },
        });
    }

    private emitPrivateCombatRoundLogs(
        gameId: string,
        attacker: Player,
        targetPlayer: Player,
        combatInfo: [PlayerCombatInfo, PlayerCombatInfo],
    ): void {
        const attackerInfo = combatInfo[0];
        const defenderInfo = combatInfo[1];
        const detailedLogs = buildDetailedCombatLogs(attacker, targetPlayer, attackerInfo, defenderInfo);
        const privateSocketIds = resolveCombatSocketIds(this.playerService, gameId, attacker.id, targetPlayer.id);
        this.emitPrivateLogs(gameId, [attacker.name, targetPlayer.name], detailedLogs, privateSocketIds);
    }

    private emitPrivateLogs(gameId: string, playersInvolved: string[], detailedLogs: string[], privateSocketIds: string[]): void {
        if (!privateSocketIds.length) return;

        for (const detailedLog of detailedLogs) {
            this.socketEmitService.emitLog(
                gameId,
                {
                    log: {
                        text: detailedLog,
                        playersInvolved,
                        time: new Date().toISOString(),
                    },
                },
                privateSocketIds,
            );
        }
    }
}
