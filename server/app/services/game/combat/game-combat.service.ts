import { ON_EVENT_OPTIONS } from '@app/constants/event.constants';
import { BATTLES_WON_VICTORY_THRESHOLD } from '@app/constants/game-logic.constants';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { PlayerActionPayloadDto } from '@app/model/dto/socket/socket-game-action.payload.dto';
import { InternalEndTurnPayload } from '@app/model/schema/events/domain-event-payloads.interface';
import { FullGame } from '@app/model/schema/full-game.interface';
import { findRespawnPosition } from '@app/services/game/combat/respawn/game-combat-respawn.utils';
import { resolveCombatTarget } from '@app/services/game/combat/targeting/game-combat-targeting.utils';
import { computeReachableTiles } from '@app/services/game/movement/reachability/game-movement-reachability.utils';
import { getTargetPosition } from '@app/services/game/shared/game-movement.utils';
import { findPlayerById, isPlayerInTurn } from '@app/services/game/shared/game-player-query.utils';
import { hasUsableAction } from '@app/services/game/shared/game-turn-action.utils';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { emitAsyncWithErrorHandling } from '@app/utils/event-emitter.utils';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { OnEvent } from '@nestjs/event-emitter/dist/decorators/on-event.decorator';

// Local constant to avoid restricted import
const MILLISECONDS_PER_SECOND = 1000;

@Injectable()
export class GameCombatService {
    private readonly logger = new Logger(GameCombatService.name);

    constructor(
        private readonly gameStoreService: GameStoreService,
        private readonly socketEmitService: SocketEmitService,
        private readonly eventEmitter: EventEmitter2,
        private readonly playerService: PlayerService,
    ) {}

    @OnEvent(DomainEvents.PlayerAttack, ON_EVENT_OPTIONS)
    async playerAttack(data: PlayerActionPayloadDto): Promise<void> {
        const game = await this.gameStoreService.getFullGame(data.gameId);
        const attacker = findPlayerById(data.playerId, game);

        if (this.cannotAttack(attacker, data.playerId, game)) return;

        const targetPlayer = this.resolveTargetPlayer(attacker, data.direction, game);
        if (!targetPlayer) return;

        this.applyAttackConsequences(attacker, targetPlayer, game);
        await this.gameStoreService.updateGame(game);
        this.emitCombatLogs(data.gameId, attacker, targetPlayer);
        await this.emitAttackUpdates(data.gameId, game, attacker, targetPlayer);
        this.emitCombatEndLog(data.gameId, attacker, targetPlayer);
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

    private applyAttackConsequences(attacker: Player, targetPlayer: Player, game: Game): void {
        attacker.state.numberOfBattlesWon++;
        attacker.state.remainingActions--;
        targetPlayer.state.position = findRespawnPosition(targetPlayer, game);

        attacker.stats.numberOfBattlesWon++;
        targetPlayer.stats.numberOfBattlesLost++;
    }

    private emitCombatLogs(gameId: string, attacker: Player, targetPlayer: Player): void {
        const time = new Date().toISOString();
        const involved = [attacker.name, targetPlayer.name];

        this.socketEmitService.emitLog(gameId, {
        this.socketEmitService.emitLog(gameId, {
            log: { text: `Début du combat entre ${attacker.name} et ${targetPlayer.name}.`, playersInvolved: involved, time },
        });

        this.emitCombatDetails(gameId, attacker, targetPlayer, time);
    }

    private emitCombatEndLog(gameId: string, attacker: Player, targetPlayer: Player): void {
        const time = new Date().toISOString();
        const involved = [attacker.name, targetPlayer.name];
        this.socketEmitService.emitLog(gameId, {
            log: { text: `Fin du combat: Victoire de ${attacker.name} contre ${targetPlayer.name}.`, playersInvolved: involved, time },
        });
    }

    private emitCombatDetails(gameId: string, attacker: Player, targetPlayer: Player, time: string): void {
        const involved = [attacker.name, targetPlayer.name];
        const attackerSocketId = this.playerService.getSocketIdFromPlayerId(gameId, attacker.id);
        const defenderSocketId = this.playerService.getSocketIdFromPlayerId(gameId, targetPlayer.id);

        const privateSockets: string[] = [];
        if (attackerSocketId) privateSockets.push(attackerSocketId);
        if (defenderSocketId) privateSockets.push(defenderSocketId);

        if (privateSockets.length === 0) return;

        const attackValue = attacker.specs.attack;
        const defenseValue = targetPlayer.specs.defense;
        const damage = Math.max(0, attackValue - defenseValue);

        // TODO: Replace with actual combat roll values when dice mechanics are implemented
        const attackText = `Calcul détaillé attaque : base ${attackValue}, bonus 0, dé 0, malus 0, total ${attackValue}`;
        const defenseText = `Calcul détaillé défense : base ${defenseValue}, bonus 0, dé 0, malus 0, total ${defenseValue}`;
        const differenceText = `Différence attaque (${attackValue}) - défense (${defenseValue}). Dégâts: ${damage}`;

        this.socketEmitService.emitLog(gameId, { log: { text: attackText, playersInvolved: involved, time } }, privateSockets);
        this.socketEmitService.emitLog(gameId, { log: { text: defenseText, playersInvolved: involved, time } }, privateSockets);
        this.socketEmitService.emitLog(gameId, { log: { text: differenceText, playersInvolved: involved, time } }, privateSockets);
        this.socketEmitService.emitLog(gameId, { log: { text: attackText, playersInvolved: involved, time } }, privateSockets);
        this.socketEmitService.emitLog(gameId, { log: { text: defenseText, playersInvolved: involved, time } }, privateSockets);
        this.socketEmitService.emitLog(gameId, { log: { text: differenceText, playersInvolved: involved, time } }, privateSockets);
    }

    private async emitAttackUpdates(gameId: string, game: Game, attacker: Player, targetPlayer: Player): Promise<void> {
        const newMoves = computeReachableTiles(game, attacker);
        const socketId = this.playerService.getSocketIdFromPlayerId(game.id, attacker.id);
        if (socketId) {
            this.socketEmitService.emitMoves(socketId, { moves: newMoves });
        }
        this.socketEmitService.emitPlayerAttacked(gameId, { players: game.players });

        if (isPlayerInTurn(targetPlayer.id, game)) {
            this.emitInternalEndTurn(gameId, targetPlayer.id);
        }

        if (isPlayerInTurn(attacker.id, game) && newMoves.length === 0 && !hasUsableAction(game, attacker)) {
            this.emitInternalEndTurn(gameId, attacker.id);
        }

        if (attacker.state.numberOfBattlesWon >= BATTLES_WON_VICTORY_THRESHOLD) {
            await this.handleGameOver(gameId, game, attacker);
        }
    }

    private async handleGameOver(gameId: string, game: Game, attacker: Player): Promise<void> {
        const fullGame = game as FullGame;
        if (fullGame.startedAtMs) {
            fullGame.endedAtMs = Date.now();
            fullGame.stats.durationInSeconds = Math.max(0, Math.floor((fullGame.endedAtMs - fullGame.startedAtMs) / MILLISECONDS_PER_SECOND));
        }
        const activePlayersList = game.players.filter((p) => !p.state.hasLeftGame);
        const activePlayerNames = activePlayersList.map((p) => p.name).join(', ');
        const currentTime = new Date().toISOString();
        const logText = `Fin de partie! Vainqueur: ${attacker.name}. Joueurs actifs: ${activePlayerNames}`;

        this.socketEmitService.emitLog(gameId, {
        this.socketEmitService.emitLog(gameId, {
            log: { text: logText, playersInvolved: [], time: currentTime },
        });
        this.socketEmitService.emitGameOver(gameId, {
            winnerPlayerId: attacker.id,
            durationInSeconds: fullGame.stats.durationInSeconds,
            endedAtMs: fullGame.endedAtMs,
        });
        this.gameStoreService.clearFinishedGame(gameId);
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
