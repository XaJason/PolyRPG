import { MIN_GAME_MAP_LAND_TILE_RATIO } from '@app/constants/validation.constants';
import { CreateGameMapDto } from '@app/model/dto/game-map/create-game-map.dto';
import { ErrorSchema } from '@app/model/schema/error.interface';
import { ExtendedMapObject } from '@app/model/schema/game-map/extended-map-object.interface';
import {
    ERROR_DESCRIPTION_INVALID,
    ERROR_INVALID_DOOR_PLACEMENT,
    ERROR_INVALID_START_POINT_PLACEMENT,
    ERROR_MAP_NOT_CONNECTED,
} from '@app/constants/game-map-validation.constants';
import { getGameMapSizeError, getRatioError, getStartPointsCountError } from '@app/services/game-map/validation/game-map-validation-messages.utils';
import { MAP_SIZES_INFOS, MOVEMENTS } from '@common/constants';
import { ErrorType } from '@common/enum/error-type.enum';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Tile } from '@common/interface/tile.interface';
import { Injectable } from '@nestjs/common';

@Injectable()
export class GameMapValidationService {
    validateGameMap(gameMap: CreateGameMapDto): ErrorSchema | null {
        const messages: string[] = [];

        if (!this.isGameMapDescriptionValid(gameMap.description)) {
            messages.push(ERROR_DESCRIPTION_INVALID);
        }

        if (!this.isGameMapSizeValid(gameMap.mapSize, gameMap.tiles)) {
            messages.push(getGameMapSizeError(MAP_SIZES_INFOS[gameMap.mapSize].size));
        }

        if (!this.isGameMapSurfaceRatioValid(gameMap.tiles)) {
            messages.push(getRatioError(MIN_GAME_MAP_LAND_TILE_RATIO));
        }

        if (!this.isGameMapConnected(gameMap.tiles)) {
            messages.push(ERROR_MAP_NOT_CONNECTED);
        }

        if (!this.areDoorsPlacementValid(gameMap.tiles)) {
            messages.push(ERROR_INVALID_DOOR_PLACEMENT);
        }

        this.validateObjectTiles(messages, gameMap);

        return messages.length > 0
            ? ({
                  type: ErrorType.Validation,
                  messages,
              } as ErrorSchema)
            : null;
    }

    private validateObjectTiles(messages: string[], gameMap: CreateGameMapDto): void {
        const mapTileObjects = this.parseGameMapObjects(gameMap.tiles);

        if (!this.isStartPointsCountValid(mapTileObjects, gameMap.mapSize)) {
            messages.push(getStartPointsCountError(MAP_SIZES_INFOS[gameMap.mapSize].maxStartPoints));
        }

        if (!this.areStartPointsPlacementValid(mapTileObjects, gameMap.tiles)) {
            messages.push(ERROR_INVALID_START_POINT_PLACEMENT);
        }
    }

    parseGameMapObjects(gameMap: Tile[][]): ExtendedMapObject[] {
        const mapObjects: ExtendedMapObject[] = [];

        gameMap.forEach((row, y) => {
            row.forEach((tile, x) => {
                if (!tile.object) return;

                mapObjects.push({
                    ...tile.object,
                    coordinate: { x, y },
                });
            });
        });

        return mapObjects;
    }

    isGameMapDescriptionValid(gameMapDescription: string): boolean {
        // AI Usage Declaration: Function generated with GitHub Copilot Agent (GPT-4o mini)
        return /\S/.test(gameMapDescription);
    }

    isGameMapSizeValid(mapSize: MapSize, gameMap: Tile[][]): boolean {
        const expectedSize = MAP_SIZES_INFOS[mapSize].size;
        return gameMap.length === expectedSize && gameMap.every((row) => row.length === expectedSize);
    }

    isGameMapSurfaceRatioValid(gameMap: Tile[][]): boolean {
        let totalTileCount = 0;
        let landTileCount = 0;
        for (const row of gameMap) {
            for (const tile of row) {
                ++totalTileCount;
                if (this.isLandTile(tile.terrainType)) {
                    ++landTileCount;
                }
            }
        }
        return landTileCount / totalTileCount > MIN_GAME_MAP_LAND_TILE_RATIO;
    }

    isLandTile(tile: MapTerrainType): boolean {
        return tile === MapTerrainType.Ground || tile === MapTerrainType.Ice || tile === MapTerrainType.Water;
    }

    isStartPointsCountValid(mapTileObjects: ExtendedMapObject[], mapSize: MapSize): boolean {
        const startPointsCount = MAP_SIZES_INFOS[mapSize].maxStartPoints;

        const uniqueStartPointKeys = new Set<string>();

        mapTileObjects
            .filter((object) => object.type === MapObjectType.StartPoint)
            .forEach((object) => {
                uniqueStartPointKeys.add(`${object.coordinate.x},${object.coordinate.y}`);
            });

        return uniqueStartPointKeys.size === startPointsCount;
    }

    areStartPointsPlacementValid(mapTileObjects: ExtendedMapObject[], gameMap: Tile[][]): boolean {
        for (const object of mapTileObjects) {
            if (object.type !== MapObjectType.StartPoint) continue;

            const startPointMapTerrainType = gameMap[object.coordinate.y][object.coordinate.x];
            if (!this.isLandTile(startPointMapTerrainType.terrainType)) {
                return false;
            }
        }
        return true;
    }

    areDoorsPlacementValid(gameMap: Tile[][]): boolean {
        return gameMap.every((row, y) =>
            row.every((tile, x) => {
                const isDoorTile = tile.terrainType === MapTerrainType.ClosedDoor || tile.terrainType === MapTerrainType.OpenDoor;
                return !isDoorTile || this.isValidDoorPlacement(gameMap, { x, y });
            }),
        );
    }

    private isValidDoorPlacement(gameMap: Tile[][], coordinate: Coordinate): boolean {
        const { x, y } = coordinate;
        const hasWallOnLeft = x > 0 && gameMap[y][x - 1].terrainType === MapTerrainType.Wall;
        const hasWallOnRight = x < gameMap[y].length - 1 && gameMap[y][x + 1].terrainType === MapTerrainType.Wall;
        const hasWallOnTop = y > 0 && gameMap[y - 1][x].terrainType === MapTerrainType.Wall;
        const hasWallOnBottom = y < gameMap.length - 1 && gameMap[y + 1][x].terrainType === MapTerrainType.Wall;

        return (hasWallOnLeft && hasWallOnRight) || (hasWallOnTop && hasWallOnBottom);
    }

    isCoordinateInMap(gameMap: Tile[][], coordinate: Coordinate): boolean {
        const { x, y } = coordinate;
        const isIntegerCoordinate = Number.isInteger(x) && Number.isInteger(y);
        if (!isIntegerCoordinate) return false;

        const isRowInBounds = y >= 0 && y < gameMap.length;
        if (!isRowInBounds) return false;

        const isColumnInBounds = x >= 0 && x < gameMap[y].length;
        return isColumnInBounds;
    }

    isPassableTile(tile: Tile): boolean {
        const isSanctuary = tile.object?.type === MapObjectType.HealthSanctuary || tile.object?.type === MapObjectType.CombatSanctuary;
        return tile.terrainType !== MapTerrainType.Wall && !isSanctuary;
    }

    // AI Usage Declaration: Function generated with Google Antigravity Agent Fast Gemini 3 Pro (High)
    isGameMapConnected(gameMap: Tile[][]): boolean {
        const [firstPassableTile, totalPassableTileCount] = this.getPassableTilesInfo(gameMap);

        if (!firstPassableTile) {
            return true;
        }

        const visited: boolean[][] = gameMap.map((row) => row.map(() => false));
        const reachablePassableTileCount = this.getReachablePassableTileCount(gameMap, firstPassableTile, visited);

        return reachablePassableTileCount === totalPassableTileCount;
    }

    // AI Usage Declaration: Function generated with Google Antigravity Agent Fast Gemini 3 Pro (High)
    private getPassableTilesInfo(gameMap: Tile[][]): [Coordinate | null, number] {
        let firstPassableTile: Coordinate | null = null;
        let totalPassableTileCount = 0;

        for (let row = 0; row < gameMap.length; row++) {
            for (let col = 0; col < gameMap[row].length; col++) {
                if (this.isPassableTile(gameMap[row][col])) {
                    if (!firstPassableTile) {
                        firstPassableTile = { x: col, y: row };
                    }
                    totalPassableTileCount++;
                }
            }
        }

        return [firstPassableTile, totalPassableTileCount];
    }

    // AI Usage Declaration: Function generated with Google Antigravity Agent Fast Gemini 3 Pro (High)
    private getReachablePassableTileCount(gameMap: Tile[][], startingCoordinate: Coordinate, visited: boolean[][]): number {
        const stack: Coordinate[] = [startingCoordinate];
        visited[startingCoordinate.y][startingCoordinate.x] = true;

        let reachablePassableTileCount = 0;

        while (stack.length > 0) {
            const current = stack.pop() as Coordinate;
            reachablePassableTileCount++;

            for (const movement of Object.values(MOVEMENTS)) {
                const newX = current.x + movement.x;
                const newY = current.y + movement.y;

                if (this.isCoordinateInMap(gameMap, { x: newX, y: newY })) {
                    if (!visited[newY][newX] && this.isPassableTile(gameMap[newY][newX])) {
                        visited[newY][newX] = true;
                        stack.push({ x: newX, y: newY });
                    }
                }
            }
        }

        return reachablePassableTileCount;
    }
}
