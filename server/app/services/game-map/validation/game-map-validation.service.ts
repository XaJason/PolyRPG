import { MIN_GAME_MAP_LAND_TILE_RATIO } from '@app/constants/validation.constants';
import { CreateGameMapDto } from '@app/model/dto/game-map/create-game-map.dto';
import { ErrorSchema } from '@app/model/schema/error.interface';
import { ExtendedMapObject } from '@app/model/schema/game-map/extended-map-object.interface';
import {
    ERROR_DESCRIPTION_INVALID,
    ERROR_INACCESSIBLE_SANCTUARY,
    ERROR_INVALID_DOOR_PLACEMENT,
    ERROR_INVALID_FLAG_PLACEMENT,
    ERROR_INVALID_SANCTUARY_TILE_TYPE,
    ERROR_INVALID_SANCTUARY_TILES,
    ERROR_INVALID_START_POINT_PLACEMENT,
    ERROR_MAP_NOT_CONNECTED,
    ERROR_NO_FLAG,
    ERROR_UNEXPECTED_FLAGS,
    ERROR_TOO_MANY_FLAGS,
    ERROR_NO_OBJECT_ON_DOOR,
    ERROR_SIDE_BY_SIDE_DOORS,
} from '@app/constants/game-map-validation.constants';
import {
    getGameMapSizeError,
    getMaxSanctuaryCountError,
    getRatioError,
    getStartPointsCountError,
} from '@app/services/game-map/validation/game-map-validation-messages.utils';
import { MAP_SIZES_INFOS, MOVEMENTS } from '@common/constants';
import { ErrorType } from '@common/enum/error-type.enum';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Tile } from '@common/interface/tile.interface';
import { Injectable } from '@nestjs/common';
import { GameType } from '@common/enum/game-type.enum';
import {
    getCoordinateKey,
    getHorizontalAdjacentCoordinates,
    getSanctuaryCoordinates,
    getSanctuaryOrigin,
    getVerticalAdjacentCoordinates,
    hasAdjacentNonWallTile,
    isCoordinateInMap,
    isPassableTile,
} from '@app/utils/game-map-validation.utils';

const SANCTUARY_TILE_COUNT = 4;
const SANCTUARY_TYPES = [MapObjectType.HealthSanctuary, MapObjectType.CombatSanctuary] as const;
interface SanctuaryValidationState {
    visitedSanctuaryCoordinates: Set<string>;
    sanctuaryOrigins: Coordinate[];
    sanctuaryObjectCountByType: Map<MapObjectType, number>;
    sanctuaryCountByType: Map<MapObjectType, number>;
}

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

        this.validateDoorsPlacement(messages, gameMap.tiles);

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

        if (!this.isStartPointCountValid(mapTileObjects, gameMap.mapSize)) {
            messages.push(getStartPointsCountError(MAP_SIZES_INFOS[gameMap.mapSize].maxStartPoints));
        }

        if (!this.isStartPointPlacementValid(mapTileObjects, gameMap.tiles)) {
            messages.push(ERROR_INVALID_START_POINT_PLACEMENT);
        }

        this.validateFlagObjects(messages, mapTileObjects, gameMap);

        const sanctuaryLimit = MAP_SIZES_INFOS[gameMap.mapSize].maxSanctuaries;
        const sanctuaryError = this.validateSanctuaryPlacement(mapTileObjects, gameMap.tiles, sanctuaryLimit);
        if (sanctuaryError) {
            messages.push(sanctuaryError);
        }
    }

    private validateFlagObjects(messages: string[], mapTileObjects: ExtendedMapObject[], gameMap: CreateGameMapDto): void {
        const flagCount = mapTileObjects.filter((object) => object.type === MapObjectType.Flag).length;

        switch (gameMap.gameType) {
            case GameType.Ctf:
                if (flagCount === 0) {
                    messages.push(ERROR_NO_FLAG);
                    return;
                }

                if (flagCount > 1) {
                    messages.push(ERROR_TOO_MANY_FLAGS);
                    return;
                }

                const validFlagPlacement = this.isFlagPlacementValid(mapTileObjects, gameMap.tiles);
                if (!validFlagPlacement) {
                    messages.push(ERROR_INVALID_FLAG_PLACEMENT);
                }
                return;
            case GameType.Classic: // Fallthrough intended
            default:
                if (flagCount > 0) {
                    messages.push(ERROR_UNEXPECTED_FLAGS);
                }
                return;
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

    isStartPointCountValid(mapTileObjects: ExtendedMapObject[], mapSize: MapSize): boolean {
        const startPointsCount = MAP_SIZES_INFOS[mapSize].maxStartPoints;

        const uniqueStartPointKeys = new Set<string>();

        mapTileObjects
            .filter((object) => object.type === MapObjectType.StartPoint)
            .forEach((object) => {
                uniqueStartPointKeys.add(`${object.coordinate.x},${object.coordinate.y}`);
            });

        return uniqueStartPointKeys.size === startPointsCount;
    }

    isFlagPlacementValid(mapTileObjects: ExtendedMapObject[], gameMap: Tile[][]): boolean {
        let foundFlag = false;
        for (const object of mapTileObjects) {
            if (object.type !== MapObjectType.Flag) continue;
            if (foundFlag) return false;

            const flagTile = gameMap[object.coordinate.y][object.coordinate.x];
            if (!this.isLandTile(flagTile.terrainType)) return false;
            foundFlag = true;
        }
        return true;
    }

    isStartPointPlacementValid(mapTileObjects: ExtendedMapObject[], gameMap: Tile[][]): boolean {
        for (const object of mapTileObjects) {
            if (object.type !== MapObjectType.StartPoint) continue;

            const startPointMapTerrainType = gameMap[object.coordinate.y][object.coordinate.x];
            if (!this.isLandTile(startPointMapTerrainType.terrainType)) {
                return false;
            }
        }
        return true;
    }

    validateDoorsPlacement(messages: string[], gameMap: Tile[][]) {
        gameMap.every((row, y) =>
            row.every((tile, x) => {
                const isDoorTile = tile.terrainType === MapTerrainType.ClosedDoor || tile.terrainType === MapTerrainType.OpenDoor;
                if (!isDoorTile) return true;

                if (tile.object) {
                    messages.push(ERROR_NO_OBJECT_ON_DOOR);
                    return false;
                }

                return this.validateDoorLocation(messages, gameMap, { x, y });
            }),
        );
    }

    private validateDoorLocation(messages: string[], gameMap: Tile[][], coordinate: Coordinate): boolean {
        const horizontalAdjacentTiles = getHorizontalAdjacentCoordinates(coordinate);
        const verticalAdjacentTiles = getVerticalAdjacentCoordinates(coordinate);

        const isTile = (terrainType: MapTerrainType) => (adjacent: Coordinate) =>
            isCoordinateInMap(gameMap, adjacent) && gameMap[adjacent.y][adjacent.x].terrainType === terrainType;

        const horizontalOpenDoor = horizontalAdjacentTiles.filter(isTile(MapTerrainType.OpenDoor));
        const verticalOpenDoor = verticalAdjacentTiles.filter(isTile(MapTerrainType.OpenDoor));
        const horizontalClosedDoor = horizontalAdjacentTiles.filter(isTile(MapTerrainType.ClosedDoor));
        const verticalClosedDoor = verticalAdjacentTiles.filter(isTile(MapTerrainType.ClosedDoor));

        if (horizontalOpenDoor.length + horizontalClosedDoor.length > 0 || verticalOpenDoor.length + verticalClosedDoor.length > 0) {
            messages.push(ERROR_SIDE_BY_SIDE_DOORS);
            return false;
        }

        const horizontalWalls = horizontalAdjacentTiles.filter(isTile(MapTerrainType.Wall));
        const verticalWalls = verticalAdjacentTiles.filter(isTile(MapTerrainType.Wall));

        const isTerrainTile = (adjacent: Coordinate) =>
            isCoordinateInMap(gameMap, adjacent) && this.isLandTile(gameMap[adjacent.y][adjacent.x].terrainType);
        const horizontalTerrain = horizontalAdjacentTiles.filter(isTerrainTile);
        const verticalTerrain = verticalAdjacentTiles.filter(isTerrainTile);

        const isValidHorizontalPlacement = horizontalWalls.length === 2 && verticalTerrain.length === 2;
        const isValidVerticalPlacement = verticalWalls.length === 2 && horizontalTerrain.length === 2;

        if (isValidHorizontalPlacement || isValidVerticalPlacement) return true;

        messages.push(ERROR_INVALID_DOOR_PLACEMENT);
        return false;
    }

    validateSanctuaryPlacement(mapTileObjects: ExtendedMapObject[], gameMap: Tile[][], sanctuaryLimit: number): string | void {
        const state: SanctuaryValidationState = {
            visitedSanctuaryCoordinates: new Set<string>(),
            sanctuaryOrigins: [],
            sanctuaryObjectCountByType: new Map<MapObjectType, number>(),
            sanctuaryCountByType: new Map<MapObjectType, number>(),
        };

        for (const object of mapTileObjects) {
            if (!SANCTUARY_TYPES.includes(object.type as (typeof SANCTUARY_TYPES)[number])) continue;

            const sanctuaryObjectError = this.validateSanctuaryObjects(object, gameMap, state);
            if (sanctuaryObjectError) return sanctuaryObjectError;
        }
        const isSanctuaryCountValid = this.isSanctuaryObjectCountValid(state.sanctuaryObjectCountByType, state.sanctuaryCountByType, sanctuaryLimit);
        if (!isSanctuaryCountValid) return getMaxSanctuaryCountError(sanctuaryLimit);

        const hasAccessibleSanctuary = state.sanctuaryOrigins.every((sanctuaryOrigin) => hasAdjacentNonWallTile(sanctuaryOrigin, gameMap));
        if (!hasAccessibleSanctuary) return ERROR_INACCESSIBLE_SANCTUARY;
    }

    private validateSanctuaryObjects(object: ExtendedMapObject, gameMap: Tile[][], state: SanctuaryValidationState): string | void {
        state.sanctuaryObjectCountByType.set(object.type, (state.sanctuaryObjectCountByType.get(object.type) ?? 0) + 1);
        if (!this.isLandTile(gameMap[object.coordinate.y][object.coordinate.x].terrainType)) return ERROR_INVALID_SANCTUARY_TILE_TYPE;

        const origin = getSanctuaryOrigin(object);
        if (!origin || state.visitedSanctuaryCoordinates.has(getCoordinateKey(origin))) return;

        state.sanctuaryOrigins.push(origin);
        state.sanctuaryCountByType.set(object.type, (state.sanctuaryCountByType.get(object.type) ?? 0) + 1);
        if (!this.isSanctuaryFootprintValid(origin, object.type, gameMap, state.visitedSanctuaryCoordinates)) return ERROR_INVALID_SANCTUARY_TILES;
    }

    private isSanctuaryTileValid(coordinate: Coordinate, expectedType: MapObjectType, gameMap: Tile[][], origin: Coordinate): boolean {
        if (!isCoordinateInMap(gameMap, coordinate)) return false;

        const tile = gameMap[coordinate.y][coordinate.x];
        if (!tile.object || tile.object.type !== expectedType) return false;
        if (!this.isLandTile(tile.terrainType)) return false;
        if (!tile.object.origin) return false;
        if (tile.object.origin.x !== origin.x || tile.object.origin.y !== origin.y) return false;

        return true;
    }

    private isSanctuaryFootprintValid(
        origin: Coordinate,
        expectedType: MapObjectType,
        gameMap: Tile[][],
        visitedSanctuaryCoordinates: Set<string>,
    ): boolean {
        for (const sanctuaryCoordinate of getSanctuaryCoordinates(origin)) {
            if (!this.isSanctuaryTileValid(sanctuaryCoordinate, expectedType, gameMap, origin)) return false;
            visitedSanctuaryCoordinates.add(getCoordinateKey(sanctuaryCoordinate));
        }

        return true;
    }

    private isSanctuaryObjectCountValid(
        sanctuaryObjectCountByType: Map<MapObjectType, number>,
        sanctuaryCountByType: Map<MapObjectType, number>,
        sanctuaryLimit: number,
    ): boolean {
        for (const sanctuaryType of SANCTUARY_TYPES) {
            const sanctuaryCount = sanctuaryCountByType.get(sanctuaryType) ?? 0;
            const sanctuaryObjectCount = sanctuaryObjectCountByType.get(sanctuaryType) ?? 0;

            if (sanctuaryCount > sanctuaryLimit) return false;
            if (sanctuaryCount === 0 && sanctuaryObjectCount !== 0) return false;

            const expectedObjectCount = sanctuaryCount * SANCTUARY_TILE_COUNT;
            if (sanctuaryObjectCount !== expectedObjectCount) return false;
        }

        return true;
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
                const tile = gameMap[row][col];
                if (isPassableTile(tile)) {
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

                if (isCoordinateInMap(gameMap, { x: newX, y: newY })) {
                    const newTile = gameMap[newY][newX];
                    if (!visited[newY][newX] && isPassableTile(newTile)) {
                        visited[newY][newX] = true;
                        stack.push({ x: newX, y: newY });
                    }
                }
            }
        }

        return reachablePassableTileCount;
    }
}
