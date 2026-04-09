import { resolveCombatTarget } from '@app/services/game/combat/targeting/game-combat-targeting.utils';
import { findPlayerByPosition } from '@app/services/game/shared/game-player-query.utils';
import { MOVEMENTS } from '@common/constants';
import { GameType } from '@common/enum/game-type.enum';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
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

    if (hasToggleableAdjacentDoor(game, adjacentTargets)) return true;

    if (hasAvailableAdjacentFlagTransfer(game, player, adjacentTargets)) return true;

    return adjacentTargets.some((target) => {
        const tile = game.gameMap.tiles[target.x]?.[target.y];
        return isInteractableMapObject(tile?.object);
    });
}

function hasToggleableAdjacentDoor(game: Game, adjacentTargets: { x: number; y: number }[]): boolean {
    return adjacentTargets.some((target) => {
        const tile = game.gameMap.tiles[target.x]?.[target.y];
        if (!tile) return false;

        const isDoor = tile.terrainType === MapTerrainType.OpenDoor || tile.terrainType === MapTerrainType.ClosedDoor;
        if (!isDoor) return false;
        if (tile.object) return false;

        return findPlayerByPosition(target, game) === null;
    });
}

function hasAvailableAdjacentFlagTransfer(game: Game, player: Player, adjacentTargets: { x: number; y: number }[]): boolean {
    if (game.gameMap.gameType !== GameType.Ctf) return false;
    if (player.team === undefined) return false;

    const playerHasFlag = player.state.hasFlag === true;
    return adjacentTargets.some((target) => {
        const adjacentPlayer = game.players.find((currentPlayer) => {
            if (currentPlayer.id === player.id) return false;
            if (currentPlayer.state.hasLeftGame) return false;

            const adjacentPosition = currentPlayer.state.position;
            return adjacentPosition?.x === target.x && adjacentPosition?.y === target.y;
        });

        if (!adjacentPlayer) return false;
        if (adjacentPlayer.team === undefined || adjacentPlayer.team !== player.team) return false;

        const adjacentHasFlag = adjacentPlayer.state.hasFlag === true;
        return adjacentHasFlag !== playerHasFlag;
    });
}

function isInteractableMapObject(mapObject: MapObject | undefined): boolean {
    if (!mapObject) return false;
    if (NON_INTERACTABLE_MAP_OBJECT_TYPES.has(mapObject.type)) return false;

    const isInactiveSanctuary =
        (mapObject.type === MapObjectType.HealthSanctuary || mapObject.type === MapObjectType.CombatSanctuary) && mapObject.cooldown > 0;

    return !isInactiveSanctuary;
}
