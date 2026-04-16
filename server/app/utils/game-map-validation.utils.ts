import { ExtendedMapObject } from '@app/game-map/interfaces/extended-map-object.interface';
import { MOVEMENTS } from '@common/common.constants';
import { ImpassableObjectType } from '@common/enum/map-object-type.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { MapObject, Tile } from '@common/interface/tile.interface';

export function getCoordinateKey(coordinate: Coordinate): string {
    return `${coordinate.x},${coordinate.y}`;
}

export function getHorizontalAdjacentCoordinates(coordinate: Coordinate): Coordinate[] {
    return [
        { x: coordinate.x + 1, y: coordinate.y },
        { x: coordinate.x - 1, y: coordinate.y },
    ];
}

export function getVerticalAdjacentCoordinates(coordinate: Coordinate): Coordinate[] {
    return [
        { x: coordinate.x, y: coordinate.y + 1 },
        { x: coordinate.x, y: coordinate.y - 1 },
    ];
}

export function getSanctuaryOrigin(object: ExtendedMapObject): Coordinate | null {
    const origin = object.origin ?? object.coordinate;
    const isOriginTile = origin.x === object.coordinate.x && origin.y === object.coordinate.y;
    return isOriginTile ? origin : null;
}

export function getSanctuaryCoordinates(origin: Coordinate): Coordinate[] {
    return [origin, { x: origin.x + 1, y: origin.y }, { x: origin.x, y: origin.y + 1 }, { x: origin.x + 1, y: origin.y + 1 }];
}

export function isCoordinateInMap(gameMap: Tile[][], coordinate: Coordinate): boolean {
    const { x, y } = coordinate;
    const isIntegerCoordinate = Number.isInteger(x) && Number.isInteger(y);
    if (!isIntegerCoordinate) return false;

    const isRowInBounds = y >= 0 && y < gameMap.length;
    if (!isRowInBounds) return false;

    const isColumnInBounds = x >= 0 && x < gameMap[y].length;
    return isColumnInBounds;
}

export function isPassableTileType(tileType: MapTerrainType): boolean {
    return tileType !== MapTerrainType.Wall;
}

export function isPassableObject(mapObject: MapObject): boolean {
    if (mapObject.type in ImpassableObjectType) return false;
    return true;
}

export function isPassableTile(tile: Tile): boolean {
    if (tile.object && !isPassableObject(tile.object)) return false;
    return isPassableTileType(tile.terrainType);
}

export function hasAdjacentNonWallTile(sanctuaryOrigin: Coordinate, gameMap: Tile[][]): boolean {
    const sanctuaryTiles = getSanctuaryCoordinates(sanctuaryOrigin);

    for (const sanctuaryTile of sanctuaryTiles) {
        for (const movement of Object.values(MOVEMENTS)) {
            const adjacentCoordinate = {
                x: sanctuaryTile.x + movement.x,
                y: sanctuaryTile.y + movement.y,
            };

            if (!isCoordinateInMap(gameMap, adjacentCoordinate)) continue;
            const adjacentTile = gameMap[adjacentCoordinate.y][adjacentCoordinate.x];

            if (isPassableTile(adjacentTile)) {
                return true;
            }
        }
    }

    return false;
}
