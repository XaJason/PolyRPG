import { isCardinalDirection } from '@app/services/game/shared/game-movement.utils';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { findPlayerByPosition } from '@app/services/game/shared/game-player-query.utils';

export function resolveCombatTarget(attacker: Player, targetLocation: Coordinate, game: Game): Player | null {
    const targetPlayer = findPlayerByPosition(targetLocation, game);
    if (!targetPlayer || targetPlayer.id === attacker.id) return null;

    const attackDirection: Coordinate = {
        x: targetLocation.x - attacker.state.position.x,
        y: targetLocation.y - attacker.state.position.y,
    };

    if (isCardinalDirection(attackDirection)) {
        return targetPlayer;
    }

    return null;
}
