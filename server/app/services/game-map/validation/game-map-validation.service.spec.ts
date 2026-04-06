/* eslint-disable max-lines -- Exhaustive testing suite.*/
/**
 * TEST STRATEGY
 * Verifies GameMapValidationService validation rules in isolation.
 * The service is instantiated directly (no DI) since it has no dependencies.
 * Each describe block targets a single validation method; the top-level
 * validateGameMap tests confirm that errors from individual rules are
 * correctly aggregated, including when multiple rules fail simultaneously.
 *
 * EDGE CASES:
 * - Whitespace-only description: visually indistinguishable from empty but
 *   is a non-empty string — must be explicitly rejected, not caught by a
 *   simple falsy check.
 * - Exact boundary surface ratio (50% land): confirms the comparison uses
 *   strict less-than rather than less-than-or-equal.
 * - Map full of walls for connectivity: no land tile means the BFS/DFS never
 *   visits any node — must return true (vacuously connected) rather than
 *   crashing or returning false.
 * - Floating point coordinates: a coordinate like (0.42, 0.91) is within the
 *   grid's numeric range yet must be rejected since tile indices are integers.
 * - Duplicate start points: the count appears valid but deduplication must
 *   cause the check to fail, confirming uniqueness is enforced separately
 *   from the raw count.
 * - Door placement on boundaries or without the required wall/terrain
 *   configuration must be rejected.
 * - Sanctuary validation edge cases: malformed cross-shaped sanctuary layouts
 *   must be rejected.
 *
 * AI USAGE DECLARATION:
 * - Header comments
 * - Test cases for flag placement in classic map
 */
import { MIN_GAME_MAP_LAND_TILE_RATIO } from '@app/constants/validation.constants';
import { CreateGameMapDto } from '@app/model/dto/game-map/create-game-map.dto';
import { GameType } from '@common/enum/game-type.enum';

import { ExtendedMapObject } from '@app/model/schema/game-map/extended-map-object.interface';
import {
    ERROR_DESCRIPTION_INVALID,
    ERROR_INVALID_FLAG_PLACEMENT,
    ERROR_INVALID_SANCTUARY_TILES,
    ERROR_INVALID_SANCTUARY_TILE_TYPE,
    ERROR_INVALID_DOOR_PLACEMENT,
    ERROR_MAP_NOT_CONNECTED,
    ERROR_NO_OBJECT_ON_DOOR,
    ERROR_TOO_MANY_FLAGS,
    ERROR_UNEXPECTED_FLAGS,
} from '@app/constants/game-map-validation.constants';
import { getGameMapSizeError, getRatioError, getStartPointsCountError } from '@app/services/game-map/validation/game-map-validation-messages.utils';
import { GameMapValidationService } from '@app/services/game-map/validation/game-map-validation.service';
import { isCoordinateInMap, isPassableObject, isPassableTile, isPassableTileType } from '@app/utils/game-map-validation.utils';
import { MAP_SIZES_INFOS } from '@common/constants';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Tile } from '@common/interface/tile.interface';

const buildTileMatrixFromTerrainTypeArray = (terrainTypeArray: MapTerrainType[][]): Tile[][] => {
    return terrainTypeArray.map((row) =>
        row.map((terrainType) => ({
            terrainType,
        })),
    );
};

const INCORRECT_ROW_MAP: Tile[][] = buildTileMatrixFromTerrainTypeArray([[0, 0, 0, 0, 0, 0, 0, 0, 0, 0]]);

const INCORRECT_COLUMN_MAP: Tile[][] = buildTileMatrixFromTerrainTypeArray([
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
]);

const INCONSISTENT_SIZE_MAP: Tile[][] = buildTileMatrixFromTerrainTypeArray([
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
]);

const WALL_MAP: Tile[][] = buildTileMatrixFromTerrainTypeArray([
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
]);

const GROUND_MAP: Tile[][] = buildTileMatrixFromTerrainTypeArray([
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
]);

const HALF_LAND_MAP: Tile[][] = buildTileMatrixFromTerrainTypeArray([
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [1, 1, 1, 1, 1, 1, 1, 1, 1, 1],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
]);

const DISCONNECTED_MAP: Tile[][] = buildTileMatrixFromTerrainTypeArray([
    [0, 2, 0, 1, 0, 1, 0, 1, 0, 2],
    [2, 0, 1, 0, 1, 0, 1, 0, 2, 0],
    [0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
    [1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    [0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
    [1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    [0, 1, 0, 1, 0, 1, 0, 1, 0, 1],
    [1, 0, 1, 0, 1, 0, 1, 0, 1, 0],
    [0, 2, 0, 1, 0, 1, 0, 1, 0, 2],
    [2, 0, 1, 0, 1, 0, 1, 0, 2, 0],
]);

const VALID_COORDINATES: Coordinate[] = [
    { x: 1, y: 1 },
    { x: 1, y: 2 },
];

const OUT_OF_BOUNDS_COORDINATES: Coordinate[] = [
    { x: 67, y: 61 },
    { x: 89, y: 420 },
];

const NEGATIVE_COORDINATES: Coordinate[] = [
    { x: -1, y: -1 },
    { x: -1, y: -2 },
];

const DUPLICATE_COORDINATES: Coordinate[] = [
    { x: 0, y: 0 },
    { x: 0, y: 0 },
];

const NON_INTEGER_COORDINATES: Coordinate[] = [
    { x: 0.42, y: 0.911 },
    { x: 0.67, y: 0.69 },
];

const injectMapObject = (map: Tile[][], coordinates: Coordinate[], mapObjectType: MapObjectType): Tile[][] => {
    const mapClone = map.map((row) =>
        row.map((tile) => ({
            ...tile,
            object: tile.object ? { ...tile.object } : undefined,
        })),
    );

    for (const coordinate of coordinates) {
        const isRowOutOfBounds = coordinate.y < 0 || coordinate.y >= mapClone.length;
        const isColumnOutOfBounds = coordinate.x < 0 || coordinate.x >= mapClone[0].length;
        const isOutOfBounds = isRowOutOfBounds || isColumnOutOfBounds;
        if (isOutOfBounds) continue;
        if (mapClone[coordinate.y][coordinate.x].object) continue;
        mapClone[coordinate.y][coordinate.x].object = {
            type: mapObjectType,
            cooldown: 0,
        };
    }
    return mapClone;
};

const generateMapObject = (coordinate: Coordinate[], mapObjectType: MapObjectType): ExtendedMapObject[] => {
    return coordinate.map((coord) => ({
        type: mapObjectType,
        coordinate: coord,
        cooldown: 0,
    }));
};

const addObjects = (map: Tile[][], mapObjectType: MapObjectType, coordinates: Coordinate[] = VALID_COORDINATES): Tile[][] => {
    return injectMapObject(map, coordinates, mapObjectType);
};

const createTile = (terrainType: MapTerrainType, objectType?: MapObjectType): Tile => {
    if (!objectType) {
        return { terrainType };
    }
    return {
        terrainType,
        object: { type: objectType, cooldown: 0 },
    };
};

const buildSquareMap = (terrainType: MapTerrainType): Tile[][] => {
    return buildTileMatrixFromTerrainTypeArray([
        [terrainType, terrainType, terrainType],
        [terrainType, terrainType, terrainType],
        [terrainType, terrainType, terrainType],
    ]);
};

const BASE_DOOR_MAP = [
    [MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground],
    [MapTerrainType.Ground, MapTerrainType.Wall, MapTerrainType.ClosedDoor, MapTerrainType.Wall, MapTerrainType.Ground],
    [MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground],
    [MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground],
    [MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground],
];

describe('GameMapValidationService', () => {
    const gameMapValidationService = new GameMapValidationService();

    // AI Usage Declaration: describe block generated with Google Antigravity Agent Fast Gemini 3 Pro (High)
    describe('validateGameMap', () => {
        let validGameMap: CreateGameMapDto;

        beforeEach(() => {
            validGameMap = {
                name: 'Valid Map',
                description: 'Valid Description',
                mapSize: MapSize.Size10X10,
                gameType: GameType.Ctf,
                tiles: addObjects(addObjects(GROUND_MAP, MapObjectType.StartPoint), MapObjectType.Flag, [{ x: 0, y: 0 }]),
            };
        });

        it('should return null for a valid game map', () => {
            expect(gameMapValidationService.validateGameMap(validGameMap)).toBeNull();
        });

        it.each([
            {
                caseName: 'description is invalid',
                mutate: (map: CreateGameMapDto) => {
                    map.description = '';
                },
                expectedError: () => ERROR_DESCRIPTION_INVALID,
            },
            {
                caseName: 'map size is invalid',
                mutate: (map: CreateGameMapDto) => {
                    map.tiles = buildTileMatrixFromTerrainTypeArray([[0, 0, 0, 0, 0]]);
                },
                expectedError: (map: CreateGameMapDto) => getGameMapSizeError(MAP_SIZES_INFOS[map.mapSize].size),
            },
            {
                caseName: 'surface ratio is invalid',
                mutate: (map: CreateGameMapDto) => {
                    map.tiles = WALL_MAP;
                },
                expectedError: () => getRatioError(MIN_GAME_MAP_LAND_TILE_RATIO),
            },
            {
                caseName: 'map is not connected',
                mutate: (map: CreateGameMapDto) => {
                    map.tiles = DISCONNECTED_MAP;
                },
                expectedError: () => ERROR_MAP_NOT_CONNECTED,
            },
            {
                caseName: 'start points count is wrong',
                mutate: (map: CreateGameMapDto) => {
                    map.mapSize = MapSize.Size15X15;
                },
                expectedError: () => getStartPointsCountError(MAP_SIZES_INFOS[MapSize.Size15X15].maxStartPoints),
            },
        ])('should return error when $caseName', ({ mutate, expectedError }) => {
            mutate(validGameMap);
            const errors = gameMapValidationService.validateGameMap(validGameMap);
            expect(errors.messages).toContain(expectedError(validGameMap));
        });

        it('should return multiple errors when multiple validations fail', () => {
            validGameMap.description = '';
            validGameMap.tiles = WALL_MAP;
            const errors = gameMapValidationService.validateGameMap(validGameMap);
            expect(errors.messages.length).toBeGreaterThan(1);
        });

        it('should return null for a valid CTF map with a single flag on a land tile', () => {
            validGameMap.gameType = GameType.Ctf;
            validGameMap.tiles = addObjects(addObjects(GROUND_MAP, MapObjectType.StartPoint), MapObjectType.Flag, [{ x: 0, y: 0 }]);

            expect(gameMapValidationService.validateGameMap(validGameMap)).toBeNull();
        });

        it('should return error when a CTF flag is placed on a wall tile', () => {
            validGameMap.gameType = GameType.Ctf;
            validGameMap.tiles = addObjects(addObjects(GROUND_MAP, MapObjectType.StartPoint), MapObjectType.Flag, [{ x: 0, y: 0 }]);
            validGameMap.tiles[0][0].terrainType = MapTerrainType.Wall;

            const errors = gameMapValidationService.validateGameMap(validGameMap);
            expect(errors.messages).toContain(ERROR_INVALID_FLAG_PLACEMENT);
        });

        it('should return error when a CTF map has multiple flags', () => {
            validGameMap.gameType = GameType.Ctf;
            validGameMap.tiles = addObjects(addObjects(GROUND_MAP, MapObjectType.StartPoint), MapObjectType.Flag, [
                { x: 0, y: 0 },
                { x: 0, y: 1 },
            ]);

            const errors = gameMapValidationService.validateGameMap(validGameMap);
            expect(errors.messages).toContain(ERROR_TOO_MANY_FLAGS);
        });

        it('should return error when a non-CTF map contains flags', () => {
            validGameMap.gameType = GameType.Classic;
            validGameMap.tiles = addObjects(addObjects(GROUND_MAP, MapObjectType.StartPoint), MapObjectType.Flag, [{ x: 0, y: 0 }]);

            const errors = gameMapValidationService.validateGameMap(validGameMap);
            expect(errors.messages).toContain(ERROR_UNEXPECTED_FLAGS);
        });

        it('should return error when a flag is added onto a classic map', () => {
            validGameMap.gameType = GameType.Classic;
            validGameMap.tiles = addObjects(GROUND_MAP, MapObjectType.StartPoint);

            const classicMapWithFlag = {
                ...validGameMap,
                tiles: addObjects(validGameMap.tiles, MapObjectType.Flag, [{ x: 0, y: 0 }]),
            };

            const errors = gameMapValidationService.validateGameMap(classicMapWithFlag);
            expect(errors.messages).toContain(ERROR_UNEXPECTED_FLAGS);
        });
    });

    describe('isGameMapDescriptionValid', () => {
        it.each([
            ['', false],
            ['   ', false],
            ['67', true],
        ])('should validate description "%s" as %s', (description: string, expectedResult: boolean) => {
            expect(gameMapValidationService.isGameMapDescriptionValid(description)).toBe(expectedResult);
        });
    });

    describe('isGameMapSizeValid', () => {
        it.each([
            { caseName: 'correct size', map: GROUND_MAP, expectedResult: true },
            { caseName: 'incorrect number of rows', map: INCORRECT_ROW_MAP, expectedResult: false },
            { caseName: 'incorrect number of columns', map: INCORRECT_COLUMN_MAP, expectedResult: false },
            { caseName: 'inconsistent row sizes', map: INCONSISTENT_SIZE_MAP, expectedResult: false },
        ])('should return $expectedResult for a map with $caseName', ({ map, expectedResult }) => {
            expect(gameMapValidationService.isGameMapSizeValid(MapSize.Size10X10, map)).toBe(expectedResult);
        });
    });

    describe('isGameMapSurfaceRatioValid', () => {
        it.each([
            { caseName: 'no land tiles', map: WALL_MAP, expectedResult: false },
            { caseName: 'only land tiles', map: GROUND_MAP, expectedResult: true },
            { caseName: '50% or less land tiles', map: HALF_LAND_MAP, expectedResult: false },
        ])('should return $expectedResult for a map with $caseName', ({ map, expectedResult }) => {
            expect(gameMapValidationService.isGameMapSurfaceRatioValid(map)).toBe(expectedResult);
        });
    });

    describe('isLandTile', () => {
        it.each([
            [MapTerrainType.Ground, true],
            [MapTerrainType.Wall, false],
            [MapTerrainType.Ice, true],
            [MapTerrainType.Water, true],
        ])('should return %s for terrain %s', (terrainType: MapTerrainType, expectedResult: boolean) => {
            expect(gameMapValidationService.isLandTile(terrainType)).toBe(expectedResult);
        });
    });

    describe('isStartPointsCountValid', () => {
        it.each([
            {
                caseName: 'correct number of start points',
                coordinates: VALID_COORDINATES,
                mapSize: MapSize.Size10X10,
                expectedResult: true,
            },
            {
                caseName: 'still missing start points',
                coordinates: VALID_COORDINATES,
                mapSize: MapSize.Size15X15,
                expectedResult: false,
            },
            {
                caseName: 'duplicate start points',
                coordinates: DUPLICATE_COORDINATES,
                mapSize: MapSize.Size10X10,
                expectedResult: false,
            },
        ])('should return $expectedResult when there are $caseName', ({ coordinates, mapSize, expectedResult }) => {
            expect(gameMapValidationService.isStartPointCountValid(generateMapObject(coordinates, MapObjectType.StartPoint), mapSize)).toBe(
                expectedResult,
            );
        });
    });

    describe('areStartPointsPlacementValid', () => {
        it.each([
            { caseName: 'all start points are on terrain', map: GROUND_MAP, expectedResult: true },
            { caseName: 'a start point is not on terrain', map: WALL_MAP, expectedResult: false },
        ])('should return $expectedResult when $caseName', ({ map, expectedResult }) => {
            expect(gameMapValidationService.isStartPointPlacementValid(generateMapObject(VALID_COORDINATES, MapObjectType.StartPoint), map)).toBe(
                expectedResult,
            );
        });
    });

    describe('isCoordinateInMap', () => {
        it.each([
            { caseName: 'in-bounds coordinate', coordinate: VALID_COORDINATES[0], expectedResult: true },
            { caseName: 'out of bounds coordinate', coordinate: OUT_OF_BOUNDS_COORDINATES[0], expectedResult: false },
            { caseName: 'negative coordinate', coordinate: NEGATIVE_COORDINATES[0], expectedResult: false },
            { caseName: 'floating point coordinate', coordinate: NON_INTEGER_COORDINATES[0], expectedResult: false },
        ])('should return $expectedResult for $caseName', ({ coordinate, expectedResult }) => {
            expect(isCoordinateInMap(GROUND_MAP, coordinate)).toBe(expectedResult);
        });
    });

    describe('isPassableTile', () => {
        it.each([
            [MapTerrainType.Ground, true],
            [MapTerrainType.Wall, false],
            [MapTerrainType.Ice, true],
            [MapTerrainType.Water, true],
        ])('should return %s for terrain %s', (terrainType: MapTerrainType, expectedResult: boolean) => {
            expect(isPassableTile(createTile(terrainType))).toBe(expectedResult);
        });

        it('should return false for a tile with an impassable object', () => {
            expect(isPassableTile(createTile(MapTerrainType.Ground, MapObjectType.HealthSanctuary))).toBe(false);
        });

        it('should return true for a tile with a passable object', () => {
            expect(isPassableTile(createTile(MapTerrainType.Ground, MapObjectType.StartPoint))).toBe(true);
        });
    });

    describe('isGameMapConnected', () => {
        it.each([
            { caseName: 'connected map', map: GROUND_MAP, expectedResult: true },
            { caseName: 'disconnected map', map: DISCONNECTED_MAP, expectedResult: false },
            { caseName: 'map with no land tile', map: WALL_MAP, expectedResult: true },
        ])('should return $expectedResult for a $caseName', ({ map, expectedResult }) => {
            expect(gameMapValidationService.isGameMapConnected(map)).toBe(expectedResult);
        });
    });

    describe('parseGameMapObjects', () => {
        it('should parse no objects from a map with no objects', () => {
            const result = gameMapValidationService.parseGameMapObjects(GROUND_MAP);
            expect(result).toEqual([]);
        });

        it('should parse objects correctly from a map with objects', () => {
            const mapWithObjects = injectMapObject(
                buildTileMatrixFromTerrainTypeArray([
                    [0, 0, 0],
                    [0, 0, 0],
                    [0, 0, 0],
                ]),
                [
                    { x: 0, y: 0 },
                    { x: 2, y: 2 },
                ],
                MapObjectType.StartPoint,
            );
            const result = gameMapValidationService.parseGameMapObjects(mapWithObjects);
            expect(result.length).toBe(2);
            expect(result[0].coordinate).toEqual({ x: 0, y: 0 });
            expect(result[1].coordinate).toEqual({ x: 2, y: 2 });
        });
    });

    describe('isFlagPlacementValid', () => {
        it('should return true when no flag is present', () => {
            const cleanMap = buildSquareMap(MapTerrainType.Ground);
            const mapObjects: ExtendedMapObject[] = [];
            expect(gameMapValidationService.isFlagPlacementValid(mapObjects, cleanMap)).toBe(true);
        });

        it('should return false when flag is on a wall', () => {
            const mapWithFlag = buildSquareMap(MapTerrainType.Wall);
            mapWithFlag[1][1].object = { type: MapObjectType.Flag, cooldown: 0 };
            const mapObjects = generateMapObject([{ x: 1, y: 1 }], MapObjectType.Flag);
            expect(gameMapValidationService.isFlagPlacementValid(mapObjects, mapWithFlag)).toBe(false);
        });

        it('should return false when there are multiple flags', () => {
            const mapWithFlags = buildSquareMap(MapTerrainType.Ground);
            mapWithFlags[1][1].object = { type: MapObjectType.Flag, cooldown: 0 };
            mapWithFlags[2][2].object = { type: MapObjectType.Flag, cooldown: 0 };
            const mapObjects = generateMapObject(
                [
                    { x: 1, y: 1 },
                    { x: 2, y: 2 },
                ],
                MapObjectType.Flag,
            );
            expect(gameMapValidationService.isFlagPlacementValid(mapObjects, mapWithFlags)).toBe(false);
        });
    });

    describe('areDoorsPlacementValid', () => {
        it('should return true when there are no doors', () => {
            const mapWithoutDoors = GROUND_MAP;
            const messages: string[] = [];

            gameMapValidationService.validateDoorsPlacement(messages, mapWithoutDoors);

            expect(messages).toEqual([]);
        });

        it.each([[MapTerrainType.ClosedDoor], [MapTerrainType.OpenDoor]])(
            'should return true when a %s is properly placed between walls with terrain on the other axis',
            (doorType: MapTerrainType) => {
                const mapWithProperDoor = buildTileMatrixFromTerrainTypeArray(BASE_DOOR_MAP);
                mapWithProperDoor[1][2].terrainType = doorType;
                const messages: string[] = [];

                gameMapValidationService.validateDoorsPlacement(messages, mapWithProperDoor);

                expect(messages).toEqual([]);
            },
        );

        it('should return true when a door is vertically placed between walls with terrain on the other axis', () => {
            const mapWithVerticalDoor = buildTileMatrixFromTerrainTypeArray([
                [MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground],
                [MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Wall, MapTerrainType.Ground, MapTerrainType.Ground],
                [MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.ClosedDoor, MapTerrainType.Ground, MapTerrainType.Ground],
                [MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Wall, MapTerrainType.Ground, MapTerrainType.Ground],
                [MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground],
            ]);
            const messages: string[] = [];

            gameMapValidationService.validateDoorsPlacement(messages, mapWithVerticalDoor);

            expect(messages).toEqual([]);
        });

        it('should return false when a door has an object on it', () => {
            const mapWithInvalidDoor = buildTileMatrixFromTerrainTypeArray([
                [MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground],
                [MapTerrainType.Ground, MapTerrainType.Wall, MapTerrainType.ClosedDoor, MapTerrainType.Wall, MapTerrainType.Ground],
                [MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground],
                [MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground],
                [MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground],
            ]);
            mapWithInvalidDoor[1][2].object = { type: MapObjectType.Flag, cooldown: 0 };
            const messages: string[] = [];

            gameMapValidationService.validateDoorsPlacement(messages, mapWithInvalidDoor);

            expect(messages).toContain(ERROR_NO_OBJECT_ON_DOOR);
        });

        it('should return false when a door is not between walls', () => {
            const mapWithBadDoor = buildTileMatrixFromTerrainTypeArray([
                [MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground],
                [MapTerrainType.Ground, MapTerrainType.ClosedDoor, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground],
                [MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground],
                [MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground],
                [MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground],
            ]);
            const messages: string[] = [];

            gameMapValidationService.validateDoorsPlacement(messages, mapWithBadDoor);

            expect(messages).toContain(ERROR_INVALID_DOOR_PLACEMENT);
        });

        it('should return false when a door is on the edge of the grid', () => {
            const mapWithEdgeDoor = buildTileMatrixFromTerrainTypeArray([
                [MapTerrainType.ClosedDoor, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground],
                [MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground],
                [MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground],
                [MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground],
                [MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.ClosedDoor],
            ]);
            const messages: string[] = [];

            gameMapValidationService.validateDoorsPlacement(messages, mapWithEdgeDoor);

            expect(messages).toContain(ERROR_INVALID_DOOR_PLACEMENT);
        });

        it('should return false when a door has non-terrain tiles next to it on the perpendicular axis', () => {
            const mapWithBadAdjacentTiles = buildTileMatrixFromTerrainTypeArray([
                [MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Wall, MapTerrainType.Ground, MapTerrainType.Ground],
                [MapTerrainType.Ground, MapTerrainType.Wall, MapTerrainType.ClosedDoor, MapTerrainType.Wall, MapTerrainType.Ground],
                [MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Wall, MapTerrainType.Ground, MapTerrainType.Ground],
                [MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground],
                [MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground],
            ]);
            const messages: string[] = [];

            gameMapValidationService.validateDoorsPlacement(messages, mapWithBadAdjacentTiles);

            expect(messages).toContain(ERROR_INVALID_DOOR_PLACEMENT);
        });
    });

    describe('areSanctuariesPlacementValid', () => {
        it('should return undefined when no sanctuaries are present', () => {
            const mapObjects: ExtendedMapObject[] = [];
            const result = gameMapValidationService.validateSanctuaryPlacement(mapObjects, GROUND_MAP, 2);
            expect(result).toBeUndefined();
        });

        it('should allow sanctuary limit per sanctuary type', () => {
            const mapWithSanctuaries = GROUND_MAP.map((row) => row.map((tile) => ({ ...tile })));
            const mapObjects: ExtendedMapObject[] = [];

            const addSanctuary = (origin: Coordinate, type: MapObjectType): void => {
                const sanctuaryCoordinates: Coordinate[] = [
                    origin,
                    { x: origin.x + 1, y: origin.y },
                    { x: origin.x, y: origin.y + 1 },
                    { x: origin.x + 1, y: origin.y + 1 },
                ];

                for (const coordinate of sanctuaryCoordinates) {
                    mapWithSanctuaries[coordinate.y][coordinate.x].object = {
                        type,
                        cooldown: 0,
                        origin,
                    };
                    mapObjects.push({
                        type,
                        cooldown: 0,
                        coordinate,
                        origin,
                    });
                }
            };

            addSanctuary({ x: 1, y: 1 }, MapObjectType.HealthSanctuary);
            addSanctuary({ x: 4, y: 4 }, MapObjectType.CombatSanctuary);

            const result = gameMapValidationService.validateSanctuaryPlacement(mapObjects, mapWithSanctuaries, 1);
            expect(result).toBeUndefined();
        });

        it('should return error when sanctuary is on a non-land tile', () => {
            const mapWithSanctuary = injectMapObject(WALL_MAP, [{ x: 1, y: 1 }], MapObjectType.HealthSanctuary);
            const mapObjects = generateMapObject([{ x: 1, y: 1 }], MapObjectType.HealthSanctuary);
            const result = gameMapValidationService.validateSanctuaryPlacement(mapObjects, mapWithSanctuary, 2);
            expect(result).toBe(ERROR_INVALID_SANCTUARY_TILE_TYPE);
        });

        it('should return error when sanctuary count exceeds limit', () => {
            const mapWithSanctuaries = GROUND_MAP;
            const mapObjects: ExtendedMapObject[] = [
                { type: MapObjectType.HealthSanctuary, coordinate: { x: 0, y: 0 }, cooldown: 0 },
                { type: MapObjectType.HealthSanctuary, coordinate: { x: 1, y: 0 }, cooldown: 0 },
                { type: MapObjectType.HealthSanctuary, coordinate: { x: 0, y: 1 }, cooldown: 0 },
                { type: MapObjectType.HealthSanctuary, coordinate: { x: 1, y: 1 }, cooldown: 0, origin: { x: 1, y: 1 } },
                { type: MapObjectType.HealthSanctuary, coordinate: { x: 2, y: 1 }, cooldown: 0 },
                { type: MapObjectType.HealthSanctuary, coordinate: { x: 1, y: 2 }, cooldown: 0 },
                { type: MapObjectType.HealthSanctuary, coordinate: { x: 2, y: 2 }, cooldown: 0, origin: { x: 2, y: 2 } },
            ];
            for (const obj of mapObjects) {
                if (
                    obj.coordinate.x >= 0 &&
                    obj.coordinate.x < mapWithSanctuaries[0].length &&
                    obj.coordinate.y >= 0 &&
                    obj.coordinate.y < mapWithSanctuaries.length
                ) {
                    mapWithSanctuaries[obj.coordinate.y][obj.coordinate.x].object = { type: obj.type, cooldown: 0 };
                    if (obj.origin) {
                        mapWithSanctuaries[obj.coordinate.y][obj.coordinate.x].object.origin = obj.origin;
                    }
                }
            }
            const result = gameMapValidationService.validateSanctuaryPlacement(mapObjects, mapWithSanctuaries, 1);
            expect(result).toBeDefined();
        });

        it('should return error when sanctuary adjacent tiles are invalid', () => {
            const mapWithBrokenSanctuary = buildTileMatrixFromTerrainTypeArray([
                [MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground],
                [MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground],
                [MapTerrainType.Ground, MapTerrainType.Ground, MapTerrainType.Ground],
            ]);

            mapWithBrokenSanctuary[1][1].object = { type: MapObjectType.HealthSanctuary, cooldown: 0 };
            mapWithBrokenSanctuary[1][2].object = { type: MapObjectType.HealthSanctuary, cooldown: 0 };
            mapWithBrokenSanctuary[1][0].object = { type: MapObjectType.HealthSanctuary, cooldown: 0 };
            mapWithBrokenSanctuary[0][1].object = { type: MapObjectType.Flag, cooldown: 0 };

            const mapObjects: ExtendedMapObject[] = [
                { type: MapObjectType.HealthSanctuary, coordinate: { x: 1, y: 1 }, cooldown: 0 },
                { type: MapObjectType.HealthSanctuary, coordinate: { x: 2, y: 1 }, cooldown: 0 },
                { type: MapObjectType.HealthSanctuary, coordinate: { x: 0, y: 1 }, cooldown: 0 },
                { type: MapObjectType.Flag, coordinate: { x: 1, y: 0 }, cooldown: 0 },
            ];

            const result = gameMapValidationService.validateSanctuaryPlacement(mapObjects, mapWithBrokenSanctuary, 2);
            expect(result).toBe(ERROR_INVALID_SANCTUARY_TILES);
        });
    });

    describe('isPassableTileType', () => {
        it.each([
            [MapTerrainType.Ground, true],
            [MapTerrainType.Wall, false],
            [MapTerrainType.Ice, true],
            [MapTerrainType.Water, true],
            [MapTerrainType.OpenDoor, true],
            [MapTerrainType.ClosedDoor, true],
        ])('should return %s for terrain %s', (terrainType: MapTerrainType, expectedResult: boolean) => {
            expect(isPassableTileType(terrainType)).toBe(expectedResult);
        });
    });

    describe('isPassableObject', () => {
        it.each([
            [MapObjectType.StartPoint, true],
            [MapObjectType.Flag, true],
            [MapObjectType.HealthSanctuary, false],
            [MapObjectType.CombatSanctuary, false],
        ])('should return %s for object %s', (objectType: MapObjectType, expectedResult: boolean) => {
            expect(isPassableObject({ type: objectType, cooldown: 0 })).toBe(expectedResult);
        });
    });
});
