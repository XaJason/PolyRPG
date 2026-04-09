import { isOutOfBounds } from '@app/services/game/shared/game-movement.utils';
import { isObjectPassable, isTerrainPassable, isTileOccupied } from '@app/services/game/shared/game.utils';
import { MOVEMENTS } from '@common/constants';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { Tile } from '@common/interface/tile.interface';

interface NeighborCollectionContext {
    grid: Tile[][];
    rows: number;
    cols: number;
    visited: Set<string>;
}

export function findNearestTile(origin: Coordinate, grid: Tile[][], isValid: (tile: Tile, pos: Coordinate) => boolean): Coordinate | null {
    const rows = grid.length;
    const cols = grid[0]?.length ?? 0;
    if (isSearchStartInvalid(origin, rows, cols)) {
        return null;
    }

    const queue: Coordinate[] = [{ ...origin }];
    const visited = new Set<string>([toCoordinateKey(origin)]);

    while (queue.length > 0) {
        const current = queue.shift();
        if (!current) {
            continue;
        }

        if (isCurrentTileValid(current, grid, isValid)) {
            return { ...current };
        }

        queue.push(
            ...collectTraversableNeighbors(current, {
                grid,
                rows,
                cols,
                visited,
            }),
        );
    }

    return null;
}

export function isFreeForRespawn(tile: Tile, position: Coordinate, players: Player[], ignoredPlayerId?: string): boolean {
    if (!isTerrainPassable(tile.terrainType)) return false;
    if (!isObjectPassable(tile.object)) return false;

    return !isTileOccupied(position, { players, excludePlayerId: ignoredPlayerId });
}

export function isFreeForFlagDrop(tile: Tile, position: Coordinate, game: Game, ignoredPlayerId?: string): boolean {
    const isOpenDoor = tile.terrainType === MapTerrainType.OpenDoor;
    if (isOpenDoor) return false;

    const isDropTerrain =
        tile.terrainType === MapTerrainType.Ground || tile.terrainType === MapTerrainType.Water || tile.terrainType === MapTerrainType.Ice;
    if (!isDropTerrain) return false;

    if (tile.object) return false;

    return !isTileOccupied(position, { players: game.players, excludePlayerId: ignoredPlayerId, ignorePlayersWhoLeft: true });
}

function toCoordinateKey(position: Coordinate): string {
    return `${position.x},${position.y}`;
}

function isSearchStartInvalid(origin: Coordinate, rows: number, cols: number): boolean {
    return rows === 0 || cols === 0 || isOutOfBounds(origin, rows, cols);
}

function isCurrentTileValid(current: Coordinate, grid: Tile[][], isValid: (tile: Tile, pos: Coordinate) => boolean): boolean {
    const currentTile = grid[current.x]?.[current.y];
    return !!currentTile && isValid(currentTile, current);
}

function collectTraversableNeighbors(current: Coordinate, context: NeighborCollectionContext): Coordinate[] {
    const { grid, rows, cols, visited } = context;
    const neighbors: Coordinate[] = [];

    for (const movement of Object.values(MOVEMENTS)) {
        const neighbor: Coordinate = { x: current.x + movement.x, y: current.y + movement.y };
        if (isOutOfBounds(neighbor, rows, cols)) continue;

        const key = toCoordinateKey(neighbor);
        if (visited.has(key)) continue;
        visited.add(key);

        const neighborTile = grid[neighbor.x]?.[neighbor.y];
        if (!neighborTile || !canTraverse(neighborTile)) continue;

        neighbors.push(neighbor);
    }

    return neighbors;
}

function canTraverse(tile: Tile): boolean {
    return isTerrainPassable(tile.terrainType) && isObjectPassable(tile.object);
}
