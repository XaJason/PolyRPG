import { PlayerActionPayloadDto } from '@app/model/dto/socket/socket-game-action.payload.dto';
import { getTargetPosition, isCardinalDirection } from '@app/services/game/shared/game-movement.utils';
import { findPlayerByPosition, isPlayerInTurn } from '@app/services/game/shared/game-player-query.utils';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';

export function resolveCombatTarget(attacker: Player, targetLocation: Coordinate, game: Game): Player | null {
    const targetPlayer = findPlayerByPosition(targetLocation, game);
    if (!targetPlayer || targetPlayer.id === attacker.id) return null;

    const areSameTeam = attacker.team !== undefined && targetPlayer.team !== undefined && attacker.team === targetPlayer.team;
    if (areSameTeam) return null;

    const attackDirection: Coordinate = {
        x: targetLocation.x - attacker.state.position.x,
        y: targetLocation.y - attacker.state.position.y,
    };

    if (isCardinalDirection(attackDirection)) {
        return targetPlayer;
    }

    return null;
}

export function cannotAttack(attacker: Player | null, playerId: string, game: Game): boolean {
    if (!attacker) return true;
    if (!isPlayerInTurn(playerId, game)) return true;
    return !attacker.state.remainingActions;
}

export function resolveTargetPlayer(attacker: Player, direction: PlayerActionPayloadDto['direction'], game: Game): Player | null {
    const targetPos = getTargetPosition(attacker, direction);
    return resolveCombatTarget(attacker, targetPos, game);
}
