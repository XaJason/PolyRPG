import { ON_EVENT_OPTIONS } from '@app/constants/event.constants';
import { BIG_DIE, POSTURE_SELECTION_TIMEOUT_DELAY, SECOND_INTERVAL_MS, SMALL_DIE } from '@app/constants/game-combat.constants';
import { BATTLES_WON_VICTORY_THRESHOLD } from '@app/constants/game-logic.constants';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { PlayerAttackPayloadDto } from '@app/model/dto/socket/socket-game-action.payload.dto';
import { ChoosePosturePayloadDto } from '@app/model/dto/socket/socket-game-choose-posture.payload.dto';
import { InternalEndTurnPayload } from '@app/model/schema/events/domain-event-payloads.interface';
import { findRespawnPosition } from '@app/services/game/combat/respawn/game-combat-respawn.utils';
import { resolveCombatTarget } from '@app/services/game/combat/targeting/game-combat-targeting.utils';
import { GameLogicService } from '@app/services/game/logic/game-logic.service';
import { computeReachableTiles } from '@app/services/game/movement/reachability/game-movement-reachability.utils';
import { findPlayerById, isPlayerInTurn } from '@app/services/game/shared/game-player-query.utils';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { emitAsyncWithErrorHandling } from '@app/utils/event-emitter.utils';
import { MOVEMENTS } from '@common/constants';
import { CombatPosture } from '@common/enum/combat-posture.enum';
import { GameStyle } from '@common/enum/game-style.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { OnEvent } from '@nestjs/event-emitter/dist/decorators/on-event.decorator';
import { PlayerCombatInfo } from '@common/interface/player-combat-stats.interface';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';

interface PostureSelectionContext {
    playersInCombat: [string, string];
    attackerPosture: CombatPosture;
    attackedPosture: CombatPosture;
    resolve: (() => void) | null;
}

@Injectable()
export class GameCombatService {
    private readonly logger = new Logger(GameCombatService.name);
    private postureSelectionContexts = new Map<string, PostureSelectionContext>();

    // We're allowing this constructor to have many parameters. Since this service acts as the orchestrator
    // for the game logic and we've done a lot of refactoring into different services to augment modularity,
    // reduce file size and follow good class responsability practices, this is necessary
    // eslint-disable-next-line max-params
    constructor(
        private readonly gameStoreService: GameStoreService,
        private readonly socketEmitService: SocketEmitService,
        private readonly eventEmitter: EventEmitter2,
        private readonly playerService: PlayerService,
        private readonly gameLogicService: GameLogicService,
    ) {}

    @OnEvent(DomainEvents.PlayerAttack, ON_EVENT_OPTIONS)
    async playerAttack(data: PlayerAttackPayloadDto): Promise<void> {
        const game = await this.gameStoreService.getGame(data.gameId);

        const attacker = findPlayerById(data.playerId, game);
        if (this.cannotAttack(attacker, data.playerId, game)) return;

        const targetPlayer = this.resolveTargetPlayer(attacker, data.direction, game);
        if (!targetPlayer) return;

        this.setupFight(game, attacker.id, targetPlayer.id);
        const context = this.postureSelectionContexts.get(game.id);

        await this.waitForPosturesOrTimeout(data.gameId);

        const combatInfo = this.getCombatInfo(attacker, targetPlayer, context, game);

        attacker.state.remainingHealth -= combatInfo[1].damageDealt;
        targetPlayer.state.remainingHealth -= combatInfo[0].damageDealt;

        this.socketEmitService.emitCombatInfo(data.gameId, { combatInfo, players: game.players });
        this.handleCombatOutcome(attacker, targetPlayer, game);
        this.gameStoreService.updateGame(game);
    }

    private setupCombatInfo(game: Game, player: Player, context: PostureSelectionContext): PlayerCombatInfo {
        const combatInfo: PlayerCombatInfo = {
            playerId: player.id,
            attackBaseValue: player.stats.attack,
            defenseBaseValue: player.stats.defense,
            attackDieValue:
                player.stats.style === GameStyle.Offensive ? Math.floor(Math.random() * BIG_DIE) + 1 : Math.floor(Math.random() * SMALL_DIE) + 1,
            defenseDieValue:
                player.stats.style === GameStyle.Offensive ? Math.floor(Math.random() * BIG_DIE) + 1 : Math.floor(Math.random() * SMALL_DIE) + 1,
            attackPostureBonus: context.attackerPosture === CombatPosture.Offensive ? 2 : 0,
            defensePostureBonus: context.attackerPosture === CombatPosture.Defensive ? 2 : 0,
            iceMalus: game.gameMap.tiles[player.state.position.x][player.state.position.y].terrainType === MapTerrainType.Ice ? 2 : 0,
            damageDealt: 0,
        };
        return combatInfo;
    }

    private getCombatInfo(attacker: Player, attacked: Player, context: PostureSelectionContext, game: Game): [PlayerCombatInfo, PlayerCombatInfo] {
        const combatInfo: [PlayerCombatInfo, PlayerCombatInfo] = [null, null];

        combatInfo[0] = this.setupCombatInfo(game, attacker, context);
        combatInfo[1] = this.setupCombatInfo(game, attacked, context);

        if (game.debugMode) {
            combatInfo[0].attackDieValue = attacker.stats.style === GameStyle.Offensive ? BIG_DIE : SMALL_DIE;
            combatInfo[0].defenseDieValue = attacker.stats.style === GameStyle.Offensive ? BIG_DIE : SMALL_DIE;
            combatInfo[1].attackDieValue = 1;
            combatInfo[1].defenseDieValue = 1;
        }

        combatInfo[0].damageDealt = Math.max(
            0,
            combatInfo[0].attackBaseValue +
                combatInfo[0].attackDieValue +
                combatInfo[0].attackPostureBonus -
                combatInfo[0].iceMalus +
                combatInfo[1].iceMalus -
                (combatInfo[1].defenseBaseValue + combatInfo[1].defenseDieValue + combatInfo[1].defensePostureBonus),
        );

        combatInfo[1].damageDealt = Math.max(
            0,
            combatInfo[1].attackBaseValue +
                combatInfo[1].attackDieValue +
                combatInfo[1].attackPostureBonus -
                combatInfo[1].iceMalus +
                combatInfo[0].iceMalus -
                (combatInfo[0].defenseBaseValue + combatInfo[0].defenseDieValue + combatInfo[0].defensePostureBonus),
        );

        return combatInfo;
    }

    @OnEvent(DomainEvents.ChoosePosture, ON_EVENT_OPTIONS)
    choosePosture(data: ChoosePosturePayloadDto): void {
        const context = this.postureSelectionContexts.get(data.gameId);
        if (data.playerId === context.playersInCombat[0]) {
            context.attackerPosture = data.posture;
        } else {
            context.attackedPosture = data.posture;
        }
        if (context.attackerPosture && context.attackedPosture) {
            context.resolve?.();
        }
    }

    private waitForPosturesOrTimeout(gameId: string): Promise<void> {
        return new Promise<void>((resolve) => {
            let remaining = POSTURE_SELECTION_TIMEOUT_DELAY;

            const players = this.postureSelectionContexts.get(gameId).playersInCombat;
            const socketIds: string[] = [
                this.playerService.getSocketIdFromPlayerId(gameId, players[0]),
                this.playerService.getSocketIdFromPlayerId(gameId, players[1]),
            ];

            const interval = setInterval(() => {
                remaining--;
                this.socketEmitService.emitCombatCountdownInfo(socketIds, { countdown: remaining });

                if (remaining <= 0) {
                    clearInterval(interval);
                    resolve();
                }
            }, SECOND_INTERVAL_MS);

            this.postureSelectionContexts.get(gameId).resolve = () => {
                clearInterval(interval);
                resolve();
            };
        });
    }

    private cannotAttack(attacker: Player | null, playerId: string, game: Game): boolean {
        if (!attacker) return true;
        if (!isPlayerInTurn(playerId, game)) return true;
        return !attacker.state.remainingActions;
    }

    private resolveTargetPlayer(attacker: Player, direction: PlayerAttackPayloadDto['direction'], game: Game): Player | null {
        const targetPos: Coordinate = {
            x: attacker.state.position.x + MOVEMENTS[direction].x,
            y: attacker.state.position.y + MOVEMENTS[direction].y,
        };

        return resolveCombatTarget(attacker, targetPos, game);
    }

    private setupFight(game: Game, attackerId: string, attackedId: string): void {
        if (!this.postureSelectionContexts.has(game.id)) {
            this.postureSelectionContexts.set(game.id, {
                playersInCombat: [attackerId, attackedId],
                attackerPosture: null,
                attackedPosture: null,
                resolve: null,
            });
        }

        this.gameLogicService.pauseTurn(game.id);

        const attacker = findPlayerById(attackerId, game);
        const targetPlayer = findPlayerById(attackedId, game);

        attacker.state.remainingActions--;

        this.socketEmitService.emitCombatInitialized(game.id, { playersInCombat: [attacker, targetPlayer] });
    }

    private handleCombatOutcome(attacker: Player, targetPlayer: Player, game: Game): void {
        if (targetPlayer.state.remainingHealth <= 0 && attacker.state.remainingHealth > 0) {
            this.handleAttackerVictory(attacker, targetPlayer, game);
        } else if (attacker.state.remainingHealth <= 0 && targetPlayer.state.remainingHealth > 0) {
            this.handleTargetVictory(attacker, targetPlayer, game);
        } else if (attacker.state.remainingHealth <= 0 && targetPlayer.state.remainingHealth <= 0) {
            this.handleBothDead(attacker, targetPlayer, game);
        } else {
            this.gameLogicService.resumeTurn(game.id);
        }
    }

    private handleAttackerVictory(attacker: Player, targetPlayer: Player, game: Game): void {
        attacker.state.numberOfBattlesWon++;
        this.respawnPlayer(targetPlayer, game);

        if (this.checkAndHandleVictory(attacker, game)) {
            return;
        }

        const newMoves = computeReachableTiles(game, attacker);
        const socketId = this.playerService.getSocketIdFromPlayerId(game.id, attacker.id);
        if (socketId) {
            this.socketEmitService.emitMoves(socketId, { moves: newMoves });
        }

        this.gameLogicService.resumeTurn(game.id);
    }

    private handleTargetVictory(attacker: Player, targetPlayer: Player, game: Game): void {
        targetPlayer.state.numberOfBattlesWon++;
        this.respawnPlayer(attacker, game);

        if (this.checkAndHandleVictory(targetPlayer, game)) {
            return;
        }

        this.emitInternalEndTurn(game.id, attacker.id);
    }

    private handleBothDead(attacker: Player, targetPlayer: Player, game: Game): void {
        this.respawnPlayer(attacker, game);
        this.respawnPlayer(targetPlayer, game);
        this.emitInternalEndTurn(game.id, attacker.id);
    }

    private respawnPlayer(player: Player, game: Game): void {
        player.state.position = findRespawnPosition(player, game);
        player.state.remainingHealth = player.stats.health;
    }

    private checkAndHandleVictory(player: Player, game: Game): boolean {
        if (player.state.numberOfBattlesWon >= BATTLES_WON_VICTORY_THRESHOLD) {
            this.socketEmitService.emitGameOver(game.id, { winnerPlayerId: player.id });
            this.gameStoreService.clearFinishedGame(game.id);
            return true;
        }
        return false;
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
}
