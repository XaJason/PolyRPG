import { resolveCombatTarget } from '@app/services/game/combat/targeting/game-combat-targeting.utils';
import { MOVEMENTS } from '@common/constants';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { MapObject } from '@common/interface/tile.interface';

const NON_INTERACTABLE_MAP_OBJECT_TYPES = new Set<MapObjectType>([MapObjectType.StartPoint, MapObjectType.Flag]);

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
        return isInteractableMapObject(tile?.object);
    });
}

function isInteractableMapObject(mapObject: MapObject | undefined): boolean {
    if (!mapObject) return false;
    if (NON_INTERACTABLE_MAP_OBJECT_TYPES.has(mapObject.type)) return false;

    const isInactiveSanctuary =
        (mapObject.type === MapObjectType.HealthSanctuary || mapObject.type === MapObjectType.CombatSanctuary) && mapObject.cooldown > 0;

    return !isInactiveSanctuary;
}
