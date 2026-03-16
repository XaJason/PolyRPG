import { resolveCombatTarget } from '@app/services/game/combat/targeting/game-combat-targeting.utils';
import { MOVEMENTS } from '@common/constants';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';

const NON_INTERACTABLE_MAP_OBJECT_TYPES = new Set<MapObjectType>([MapObjectType.StartPoint]);

export function hasUsableAction(game: Game, player: Player): boolean {
    if (player.state.remainingActions <= 0) return false;

    const adjacentTargets = Object.values(MOVEMENTS).map((movement) => ({
        x: player.state.position.x + movement.x,
        y: player.state.position.y + movement.y,
    }));

    const hasAdjacentEnemy = adjacentTargets.some((target) => resolveCombatTarget(player, target, game) !== null);
    if (hasAdjacentEnemy) return true;

    return adjacentTargets.some((target) => {
        const tile = game.gameMap.tiles[target.x]?.[target.y];
        const objectType = tile?.object?.type;
        return objectType !== undefined && !NON_INTERACTABLE_MAP_OBJECT_TYPES.has(objectType);
    });
}
