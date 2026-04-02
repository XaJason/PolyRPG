import { ON_EVENT_OPTIONS } from '@app/constants/event.constants';
import {
    buildCombatLossMessage,
    COMBAT_TIE_MESSAGE,
    COMBAT_WIN_MESSAGE,
    ICE_MALUS,
    POSTURE_BOOST,
    POSTURE_SELECTION_TIMEOUT_DELAY,
    SECOND_INTERVAL_MS,
} from '@app/constants/game-combat.constants';
import { BATTLES_WON_VICTORY_THRESHOLD } from '@app/constants/game-logic.constants';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { ChoosePosturePayloadDto } from '@app/model/dto/socket/socket-game-choose-posture.payload.dto';
import {
    InternalEndTurnPayload,
    InternalPauseTurnPayload,
    InternalResumeTurnPayload,
} from '@app/model/schema/events/domain-event-payloads.interface';
import { PlayerActionPayloadDto } from '@app/model/dto/socket/socket-game-action.payload.dto';
import { FullGame } from '@app/model/schema/full-game.interface';
import { findRespawnPosition } from '@app/services/game/combat/respawn/game-combat-respawn.utils';
import { resolveCombatTarget } from '@app/services/game/combat/targeting/game-combat-targeting.utils';
import { computeReachableTiles } from '@app/services/game/movement/reachability/game-movement-reachability.utils';
import { findPlayerById, isPlayerInTurn } from '@app/services/game/shared/game-player-query.utils';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { emitAsyncWithErrorHandling } from '@app/utils/event-emitter.utils';
import { CombatPosture } from '@common/enum/combat-posture.enum';
import { GameStyle } from '@common/enum/game-style.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { Game } from '@common/interface/game.interface';
import { PlayerCombatInfo } from '@common/interface/player-combat-stats.interface';
import { Player } from '@common/interface/player.interface';
import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { OnEvent } from '@nestjs/event-emitter/dist/decorators/on-event.decorator';
import { getTargetPosition } from '@app/services/game/shared/game-movement.utils';
import { rollDice } from '@app/services/game/shared/game-combat.utils';
import { BIG_DIE, SMALL_DIE } from '@common/constants';

interface PostureSelectionContext {
    playersInCombat: [string, string];
    attackerPosture: CombatPosture | null;
    attackedPosture: CombatPosture | null;
    resolve: (() => void) | null;
    round: number;

    // AI suggested fields to have cleaner forfeit handling and avoid
    // potential issues with intervals after timeouts/forfeits/exceptions
    forfeitWinnerId?: string;
    activeInterval: ReturnType<typeof setInterval> | null;
}

// Local constant to avoid restricted import
const MILLISECONDS_PER_SECOND = 1000;

@Injectable()
export class GameCombatService implements OnModuleDestroy {
    private readonly logger = new Logger(GameCombatService.name);
    private readonly postureSelectionContexts = new Map<string, PostureSelectionContext>();

    constructor(
        private readonly gameStoreService: GameStoreService,
        private readonly socketEmitService: SocketEmitService,
        private readonly eventEmitter: EventEmitter2,
        private readonly playerService: PlayerService,
    ) {}

    onModuleDestroy(): void {
        for (const gameId of this.postureSelectionContexts.keys()) {
            this.cleanupCombat(gameId);
        }
    }

    @OnEvent(DomainEvents.PlayerAttack, ON_EVENT_OPTIONS)
    async playerAttack(data: PlayerActionPayloadDto): Promise<void> {
        const game = await this.gameStoreService.getFullGame(data.gameId);
        const attacker = findPlayerById(data.playerId, game);

        if (this.cannotAttack(attacker, data.playerId, game)) return;

        const targetPlayer = this.resolveTargetPlayer(attacker, data.direction, game);
        if (!targetPlayer) return;
        this.setupFight(game, attacker.id, targetPlayer.id);

        while (attacker.state.remainingHealth > 0 && targetPlayer.state.remainingHealth > 0) {
            const context = this.postureSelectionContexts.get(game.id);
            if (!context) break;

            context.attackerPosture = null;
            context.attackedPosture = null;

            await this.waitForPosturesOrTimeout(data.gameId);

            if (await this.handleForfeit(data.gameId, game)) return;

            const currentContext = this.postureSelectionContexts.get(game.id);
            const combatInfo = this.getCombatInfo(attacker, targetPlayer, currentContext, game);

            this.applyCombatRoundResult(attacker, targetPlayer, combatInfo);
            this.socketEmitService.emitCombatInfo(data.gameId, { combatInfo, players: game.players });
            currentContext.round++;
        }

        this.cleanupCombat(game.id);
        await this.handleCombatOutcome(attacker, targetPlayer, game);
        this.socketEmitService.emitCombatEnded(game.id);
        this.socketEmitService.emitPlayerAttacked(game.id, { players: game.players });
    }

    @OnEvent(DomainEvents.ChoosePosture, ON_EVENT_OPTIONS)
    choosePosture(data: ChoosePosturePayloadDto): void {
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

    // AI use declaration, method called by GameLogic to cleanup the combat context on mid fight give-ups
    handleGiveUpMidFight(gameId: string, playerId: string): void {
        const context = this.postureSelectionContexts.get(gameId);
        if (!context) return;
        if (!context.playersInCombat.includes(playerId)) return;

        const opponentId = context.playersInCombat.find((id) => id !== playerId);
        context.forfeitWinnerId = opponentId;
        context.resolve?.();
    }

    // AI generated function to handle forfeits
    private async handleForfeit(gameId: string, game: Game): Promise<boolean> {
        const context = this.postureSelectionContexts.get(gameId);
        if (!context) return true;

        if (!context.forfeitWinnerId) return false;

        this.cleanupCombat(gameId);
        this.socketEmitService.emitCombatEnded(gameId);

        const winner = findPlayerById(context.forfeitWinnerId, game);
        if (!winner) return true;

        winner.state.numberOfBattlesWon++;
        await this.gameStoreService.updateGame(game);
        this.checkAndHandleVictory(winner, game);
        return true;
    }

    private cleanupCombat(gameId: string): void {
        const context = this.postureSelectionContexts.get(gameId);
        if (!context) return;
        if (context.activeInterval !== null) {
            clearInterval(context.activeInterval);
            context.activeInterval = null;
        }
        this.postureSelectionContexts.delete(gameId);
    }

    private getCombatInfo(attacker: Player, attacked: Player, context: PostureSelectionContext, game: Game): [PlayerCombatInfo, PlayerCombatInfo] {
        const combatInfo: [PlayerCombatInfo, PlayerCombatInfo] = [
            this.setupCombatInfo(game, attacker, context.attackerPosture, context.round),
            this.setupCombatInfo(game, attacked, context.attackedPosture, context.round),
        ];

        if (game.debugMode) {
            combatInfo[0].attackDieValue = attacker.specs.style === GameStyle.Offensive ? BIG_DIE : SMALL_DIE;
            combatInfo[0].defenseDieValue = attacker.specs.style === GameStyle.Offensive ? BIG_DIE : SMALL_DIE;
            combatInfo[1].attackDieValue = 1;
            combatInfo[1].defenseDieValue = 1;
        }

        combatInfo[0].damageDealt = Math.max(
            0,
            combatInfo[0].player.specs.attack +
                combatInfo[0].attackDieValue +
                combatInfo[0].attackPostureBonus -
                combatInfo[0].iceMalus +
                combatInfo[1].iceMalus -
                (combatInfo[1].player.specs.defense + combatInfo[1].defenseDieValue + combatInfo[1].defensePostureBonus),
        );
        combatInfo[1].damageDealt = Math.max(
            0,
            combatInfo[1].player.specs.attack +
                combatInfo[1].attackDieValue +
                combatInfo[1].attackPostureBonus +
                combatInfo[0].iceMalus -
                (combatInfo[1].iceMalus + combatInfo[0].player.specs.defense + combatInfo[0].defenseDieValue + combatInfo[0].defensePostureBonus),
        );

        return combatInfo;
    }

    // This method initializes the information that will be sent to the client to display
    // the combat info
    private setupCombatInfo(game: Game, player: Player, posture: CombatPosture, round: number): PlayerCombatInfo {
        return {
            player,
            round,
            attackDieValue: rollDice(player.specs.style === GameStyle.Offensive ? BIG_DIE : SMALL_DIE),
            defenseDieValue: rollDice(player.specs.style === GameStyle.Offensive ? BIG_DIE : SMALL_DIE),
            attackPostureBonus: posture === CombatPosture.Offensive ? POSTURE_BOOST : 0,
            defensePostureBonus: posture === CombatPosture.Defensive ? POSTURE_BOOST : 0,
            iceMalus: game.gameMap.tiles[player.state.position.x][player.state.position.y].terrainType === MapTerrainType.Ice ? ICE_MALUS : 0,
            damageDealt: 0,
        };
    }

    // AI refactored
    private waitForPosturesOrTimeout(gameId: string): Promise<void> {
        return new Promise<void>((resolve) => {
            const context = this.postureSelectionContexts.get(gameId);

            context.resolve = () => {
                if (context.activeInterval !== null) {
                    clearInterval(context.activeInterval);
                    context.activeInterval = null;
                }
                resolve();
            };

            this.socketEmitService.emitCombatNextRound(gameId);

            let remaining = POSTURE_SELECTION_TIMEOUT_DELAY;
            const players = context.playersInCombat;
            const socketIds: string[] = [
                this.playerService.getSocketIdFromPlayerId(gameId, players[0]),
                this.playerService.getSocketIdFromPlayerId(gameId, players[1]),
            ];

            context.activeInterval = setInterval(() => {
                this.socketEmitService.emitCombatCountdownInfo(socketIds, { countdown: remaining });
                remaining--;
                if (remaining < 0) {
                    context.activeInterval = null;
                    resolve();
                }
            }, SECOND_INTERVAL_MS);

            if (context.attackerPosture != null && context.attackedPosture != null) {
                context.resolve();
            }
        });
    }

    private cannotAttack(attacker: Player | null, playerId: string, game: Game): boolean {
        if (!attacker) return true;
        if (!isPlayerInTurn(playerId, game)) return true;
        return !attacker.state.remainingActions;
    }

    private resolveTargetPlayer(attacker: Player, direction: PlayerActionPayloadDto['direction'], game: Game): Player | null {
        const targetPos = getTargetPosition(attacker, direction);

        return resolveCombatTarget(attacker, targetPos, game);
    }

    private setupFight(game: Game, attackerId: string, attackedId: string): void {
        if (!this.postureSelectionContexts.has(game.id)) {
            this.postureSelectionContexts.set(game.id, {
                playersInCombat: [attackerId, attackedId],
                attackerPosture: null,
                attackedPosture: null,
                resolve: null,
                activeInterval: null,
                round: 1,
            });
        }

        this.emitInternalPauseTurn(game.id);

        const attacker = findPlayerById(attackerId, game);
        const targetPlayer = findPlayerById(attackedId, game);

        attacker.state.remainingActions--;

        this.socketEmitService.emitCombatInitialized(game.id, { playersInCombat: [attacker, targetPlayer] });
    }

    private async handleCombatOutcome(attacker: Player, targetPlayer: Player, game: Game): Promise<void> {
        if (targetPlayer.state.remainingHealth <= 0 && attacker.state.remainingHealth > 0) {
            await this.handleAttackerVictory(attacker, targetPlayer, game);
            await this.sendCombatResultNotification(game, attacker, targetPlayer);
        } else if (attacker.state.remainingHealth <= 0 && targetPlayer.state.remainingHealth > 0) {
            await this.handleTargetVictory(attacker, targetPlayer, game);
            await this.sendCombatResultNotification(game, targetPlayer, attacker);
        } else if (attacker.state.remainingHealth <= 0 && targetPlayer.state.remainingHealth <= 0) {
            await this.handleBothDead(attacker, targetPlayer, game);
            await this.sendCombatResultNotification(game, undefined, undefined, [attacker, targetPlayer]);
        } else {
            this.emitInternalResumeTurn(game.id);
        }
    }

    private async sendCombatResultNotification(game: Game, winner?: Player, loser?: Player, tie?: [Player, Player]): Promise<void> {
        if (tie) {
            for (const player of tie) {
                await this.emitCombatFinalResultsToPlayer(game, player, COMBAT_TIE_MESSAGE);
            }
        } else if (winner && loser) {
            await this.emitCombatFinalResultsToPlayer(game, winner, COMBAT_WIN_MESSAGE);
            await this.emitCombatFinalResultsToPlayer(game, loser, buildCombatLossMessage(winner.name));
        }
    }

    private async emitCombatFinalResultsToPlayer(game: Game, player: Player, message: string) {
        this.socketEmitService.emitCombatFinalResults(this.playerService.getSocketIdFromPlayerId(game.id, player.id), {
            message,
        });
    }

    private async handleAttackerVictory(attacker: Player, targetPlayer: Player, game: Game): Promise<void> {
        attacker.state.numberOfBattlesWon++;
        attacker.stats.numberOfBattlesWon++;
        targetPlayer.stats.numberOfBattlesLost++;
        this.respawnPlayer(targetPlayer, game);
        await this.gameStoreService.updateGame(game);

        if (this.checkAndHandleVictory(attacker, game)) {
            return;
        }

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
        this.respawnPlayer(attacker, game);
        await this.gameStoreService.updateGame(game);

        if (this.checkAndHandleVictory(targetPlayer, game)) {
            return;
        }

        this.emitInternalEndTurn(game.id, attacker.id);
    }

    private async handleBothDead(attacker: Player, targetPlayer: Player, game: Game): Promise<void> {
        this.respawnPlayer(attacker, game);
        this.respawnPlayer(targetPlayer, game);
        await this.gameStoreService.updateGame(game);
        this.emitInternalEndTurn(game.id, attacker.id);
    }

    private respawnPlayer(player: Player, game: Game): void {
        player.state.position = findRespawnPosition(player, game);
        player.state.remainingHealth = player.specs.health;
    }

    private checkAndHandleVictory(player: Player, game: Game): boolean {
        if (player.state.numberOfBattlesWon >= BATTLES_WON_VICTORY_THRESHOLD) {
            const fullGame = game as FullGame;
            if (fullGame.startedAtMs) {
                fullGame.endedAtMs = Date.now();
                fullGame.stats.durationInSeconds = Math.max(0, Math.floor((fullGame.endedAtMs - fullGame.startedAtMs) / MILLISECONDS_PER_SECOND));
            }
            this.socketEmitService.emitGameOver(game.id, {
                winnerPlayerId: player.id,
                durationInSeconds: fullGame.stats.durationInSeconds,
                endedAtMs: fullGame.endedAtMs,
            });
            this.gameStoreService.clearFinishedGame(game.id);
            return true;
        }
        return false;
    }

    private applyCombatRoundResult(attacker: Player, targetPlayer: Player, combatInfo: [PlayerCombatInfo, PlayerCombatInfo]): void {
        attacker.state.remainingHealth -= combatInfo[1].damageDealt;
        targetPlayer.state.remainingHealth -= combatInfo[0].damageDealt;

        attacker.stats.totalHealthLost += combatInfo[1].damageDealt;
        attacker.stats.totalDamageDealt += combatInfo[0].damageDealt;
        targetPlayer.stats.totalHealthLost += combatInfo[0].damageDealt;
        targetPlayer.stats.totalDamageDealt += combatInfo[1].damageDealt;
    }

    private emitInternalEndTurn(gameId: string, playerId: string): void {
        const socketId = this.playerService.getSocketIdFromPlayerId(gameId, playerId);
        if (!socketId) return;

        emitAsyncWithErrorHandling(this.eventEmitter, this.logger, DomainEvents.EndTurn, {
            gameId,
            playerId,
            socketId,
        } as InternalEndTurnPayload);
    }

    private emitInternalPauseTurn(gameId: string): void {
        emitAsyncWithErrorHandling(this.eventEmitter, this.logger, DomainEvents.PauseTurn, {
            gameId,
        } as InternalPauseTurnPayload);
    }

    private emitInternalResumeTurn(gameId: string): void {
        emitAsyncWithErrorHandling(this.eventEmitter, this.logger, DomainEvents.ResumeTurn, {
            gameId,
        } as InternalResumeTurnPayload);
    }
}
