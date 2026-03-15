import { ON_EVENT_OPTIONS } from '@app/constants/event.constants';
import { BATTLES_WON_VICTORY_THRESHOLD } from '@app/constants/game-logic.constants';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { PlayerAttackPayloadDto } from '@app/model/dto/socket/socket-game-action.payload.dto';
import { GameInteractionPayloadDto } from '@app/model/dto/socket/socket-game-interaction.payload.dto';
import { GameCombatReachabilityService } from '@app/services/game-combat/game-combat-reachability.service';
import { GameCombatRespawnService } from '@app/services/game-combat/game-combat-respawn.service';
import { GameCombatTargetingService } from '@app/services/game-combat/game-combat-targeting.service';
import { GameStoreService } from '@app/services/game-store/game-store.service';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { MOVEMENTS } from '@common/constants';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { Inject, Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { OnEvent } from '@nestjs/event-emitter/dist/decorators/on-event.decorator';

@Injectable()
export class GameCombatService {
    @Inject(GameCombatTargetingService)
    private readonly gameCombatTargetingService: GameCombatTargetingService;

    @Inject(GameCombatRespawnService)
    private readonly gameCombatRespawnService: GameCombatRespawnService;

    @Inject(GameCombatReachabilityService)
    private readonly gameCombatReachabilityService: GameCombatReachabilityService;

    public constructor(
        private readonly gameStoreService: GameStoreService,
        private readonly socketEmitService: SocketEmitService,
        private readonly eventEmitter: EventEmitter2,
        private readonly playerService: PlayerService,
    ) {}

    @OnEvent(DomainEvents.PlayerAttack, ON_EVENT_OPTIONS)
    public async playerAttack(data: PlayerAttackPayloadDto): Promise<void> {
        const game = await this.gameStoreService.getGame(data.gameId);
        const attacker = GameCombatTargetingService.findPlayerById(data.playerId, game);

        if (this.shouldAbortAttack(attacker, data.playerId, game)) return;

        const targetPlayer = this.resolveTargetPlayer(attacker, data.direction, game);
        if (!targetPlayer) return;

        this.applyAttackConsequences(attacker, targetPlayer, game);
        await this.gameStoreService.updateGame(game);
        this.emitAttackUpdates(data.gameId, game, attacker, targetPlayer);
    }

    private shouldAbortAttack(attacker: Player | null, playerId: string, game: Game): boolean {
        if (!attacker) return true;
        if (!this.gameCombatTargetingService.isInTurn(playerId, game)) return true;
        return !attacker.state.remainingActions;
    }

    private resolveTargetPlayer(attacker: Player, direction: PlayerAttackPayloadDto['direction'], game: Game): Player | null {
        const targetPos: Coordinate = {
            x: attacker.state.position.x + MOVEMENTS[direction].x,
            y: attacker.state.position.y + MOVEMENTS[direction].y,
        };

        return this.gameCombatTargetingService.getTarget(attacker, targetPos, game);
    }

    private applyAttackConsequences(attacker: Player, targetPlayer: Player, game: Game): void {
        attacker.state.numberOfBattlesWon++;
        attacker.state.remainingActions--;
        targetPlayer.state.position = this.gameCombatRespawnService.findRespawnPosition(targetPlayer, game);
    }

    private emitAttackUpdates(gameId: string, game: Game, attacker: Player, targetPlayer: Player): void {
        const newMoves = GameCombatReachabilityService.computeReachableTiles(game, attacker);
        const socketId = this.playerService.getSocketIdFromPlayerId(game.id, attacker.id);
        if (socketId) {
            this.socketEmitService.emitMoves(socketId, { moves: newMoves });
        }

        this.socketEmitService.emitPlayerAttacked(gameId, { players: game.players });

        if (this.gameCombatTargetingService.isInTurn(targetPlayer.id, game)) {
            this.eventEmitter.emit(DomainEvents.EndTurn, {
                gameId,
                playerId: targetPlayer.id,
            } as GameInteractionPayloadDto);
        }

        if (attacker.state.numberOfBattlesWon >= BATTLES_WON_VICTORY_THRESHOLD) {
            this.socketEmitService.emitGameOver(gameId, { winnerPlayerId: attacker.id });
        }
    }
}
