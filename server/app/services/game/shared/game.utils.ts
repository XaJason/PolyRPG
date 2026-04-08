import { isOutOfBounds } from '@app/services/game/shared/game-movement.utils';
import { TILE_MOVEMENT_COST } from '@common/constants';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { MapObject } from '@common/interface/tile.interface';
import { isPlayerAtPosition } from './game-player-query.utils';
import { MapObjectType } from '@common/enum/map-object-type.enum';

export interface TileOccupancyOptions {
    players: Player[];
    excludePlayerId?: string;
    ignorePlayersWhoLeft?: boolean;
}

export interface TerrainTileFreeOptions {
    game: Game;
    players: Player[];
    excludePlayerId?: string;
}

export function isTileOccupied(position: Coordinate, options: TileOccupancyOptions): boolean {
    const { players, excludePlayerId, ignorePlayersWhoLeft = false } = options;
    return players.some((player) => {
        const isExcluded = player.id === excludePlayerId;
        const hasLeft = player.state.hasLeftGame;
        if (isExcluded) return false;
        if (ignorePlayersWhoLeft && hasLeft) return false;

        return isPlayerAtPosition(player, position);
    });
}

export function getTileMovementCost(game: Game, coordinate: Coordinate): number {
    const tiles = game.gameMap.tiles;
    if (!isObjectPassable(tiles[coordinate.x][coordinate.y].object)) return -1;
    return TILE_MOVEMENT_COST[tiles[coordinate.x][coordinate.y].terrainType];
}

export function isTerrainPassable(terrain: MapTerrainType): boolean {
    return TILE_MOVEMENT_COST[terrain] !== -1;
}

export function isObjectPassable(mapObject: MapObject | undefined): boolean {
    if (!mapObject) return true;

    if (mapObject.type === MapObjectType.CombatSanctuary || mapObject.type === MapObjectType.HealthSanctuary) return false;

    return true;
}

export function isCoordinatePassableByTerrain(game: Game, coordinate: Coordinate): boolean {
    return getTileMovementCost(game, coordinate) !== -1;
}

export function isTerrainTileFree(position: Coordinate, options: TerrainTileFreeOptions): boolean {
    const { game, players, excludePlayerId } = options;
    const tiles = game.gameMap.tiles;
    const rows = tiles.length;
    const cols = tiles[0].length;
    if (isOutOfBounds(position, rows, cols)) return false;

    const tile = tiles[position.x][position.y];
    if (!tile) return false;
    if (!isTerrainPassable(tile.terrainType)) return false;
    if (!isObjectPassable(tile.object)) return false;

    return !isTileOccupied(position, { players, excludePlayerId, ignorePlayersWhoLeft: true });
}
