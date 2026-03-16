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
 *
 * AI USAGE DECLARATION:
 * - Header comments
 */
import { MIN_GAME_MAP_LAND_TILE_RATIO } from '@app/constants/validation.constants';
import { CreateGameMapDto } from '@app/model/dto/game-map/create-game-map.dto';
import { GameType } from '@common/enum/game-type.enum';

import { ExtendedMapObject } from '@app/model/schema/game-map/extended-map-object.interface';
import { ERROR_DESCRIPTION_INVALID, ERROR_MAP_NOT_CONNECTED } from '@app/constants/game-map-validation.constants';
import { getGameMapSizeError, getRatioError, getStartPointsCountError } from '@app/services/game-map/validation/game-map-validation-messages.utils';
import { GameMapValidationService } from '@app/services/game-map/validation/game-map-validation.service';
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
    for (const coordinate of coordinates) {
        const isRowOutOfBounds = coordinate.y < 0 || coordinate.y >= map.length;
        const isColumnOutOfBounds = coordinate.x < 0 || coordinate.x >= map[0].length;
        const isOutOfBounds = isRowOutOfBounds || isColumnOutOfBounds;
        if (isOutOfBounds) continue;
        if (map[coordinate.y][coordinate.x].object) continue;
        map[coordinate.y][coordinate.x].object = {
            type: mapObjectType,
        };
    }
    return map;
};

const generateMapObject = (coordinate: Coordinate[], mapObjectType: MapObjectType): ExtendedMapObject[] => {
    return coordinate.map((coord) => ({
        type: mapObjectType,
        coordinate: coord,
    }));
};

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
                gameType: GameType.Classic,
                tiles: injectMapObject(GROUND_MAP, VALID_COORDINATES, MapObjectType.StartPoint),
            };
        });

        it('should return null for a valid game map', () => {
            expect(gameMapValidationService.validateGameMap(validGameMap)).toBeNull();
        });

        it('should return error when description is invalid', () => {
            validGameMap.description = '';
            const errors = gameMapValidationService.validateGameMap(validGameMap);
            expect(errors.messages).toContain(ERROR_DESCRIPTION_INVALID);
        });

        it('should return error when map size is invalid', () => {
            validGameMap.tiles = buildTileMatrixFromTerrainTypeArray([[0, 0, 0, 0, 0]]);
            const errors = gameMapValidationService.validateGameMap(validGameMap);
            expect(errors.messages).toContain(getGameMapSizeError(MAP_SIZES_INFOS[validGameMap.mapSize].size));
        });

        it('should return error when surface ratio is invalid', () => {
            validGameMap.tiles = WALL_MAP;
            const errors = gameMapValidationService.validateGameMap(validGameMap);
            expect(errors.messages).toContain(getRatioError(MIN_GAME_MAP_LAND_TILE_RATIO));
        });

        it('should return error when map is not connected', () => {
            validGameMap.tiles = DISCONNECTED_MAP;
            const errors = gameMapValidationService.validateGameMap(validGameMap);
            expect(errors.messages).toContain(ERROR_MAP_NOT_CONNECTED);
        });

        it('should return error when start points count is wrong', () => {
            validGameMap.mapSize = MapSize.Size15X15;
            const errors = gameMapValidationService.validateGameMap(validGameMap);
            expect(errors.messages).toContain(getStartPointsCountError(MAP_SIZES_INFOS[MapSize.Size15X15].maxStartPoints));
        });

        it('should return multiple errors when multiple validations fail', () => {
            validGameMap.description = '';
            validGameMap.tiles = WALL_MAP;
            const errors = gameMapValidationService.validateGameMap(validGameMap);
            expect(errors.messages.length).toBeGreaterThan(1);
        });
    });

    describe('isGameMapDescriptionValid', () => {
        it('should return false for an empty description', () => {
            expect(gameMapValidationService.isGameMapDescriptionValid('')).toBe(false);
        });

        it('should return false for a description with only spaces', () => {
            expect(gameMapValidationService.isGameMapDescriptionValid('   ')).toBe(false);
        });

        it('should return true for a non-empty description', () => {
            expect(gameMapValidationService.isGameMapDescriptionValid('67')).toBe(true);
        });
    });

    describe('isGameMapSizeValid', () => {
        it('should return true for a map with correct size', () => {
            expect(gameMapValidationService.isGameMapSizeValid(MapSize.Size10X10, GROUND_MAP)).toBe(true);
        });

        it('should return false for a map with incorrect number of rows', () => {
            expect(gameMapValidationService.isGameMapSizeValid(MapSize.Size10X10, INCORRECT_ROW_MAP)).toBe(false);
        });

        it('should return false for a map with incorrect number of columns', () => {
            expect(gameMapValidationService.isGameMapSizeValid(MapSize.Size10X10, INCORRECT_COLUMN_MAP)).toBe(false);
        });

        it('should return false for a map with inconsistent row sizes', () => {
            expect(gameMapValidationService.isGameMapSizeValid(MapSize.Size10X10, INCONSISTENT_SIZE_MAP)).toBe(false);
        });
    });

    describe('isGameMapSurfaceRatioValid', () => {
        it('should return false for a map with no land tiles', () => {
            expect(gameMapValidationService.isGameMapSurfaceRatioValid(WALL_MAP)).toBe(false);
        });

        it('should return true for a map with only land tiles', () => {
            expect(gameMapValidationService.isGameMapSurfaceRatioValid(GROUND_MAP)).toBe(true);
        });

        it('should return false for a map with 50% or less land tiles', () => {
            expect(gameMapValidationService.isGameMapSurfaceRatioValid(HALF_LAND_MAP)).toBe(false);
        });
    });

    describe('isLandTile', () => {
        it('should return true for a ground tile', () => {
            expect(gameMapValidationService.isLandTile(MapTerrainType.Ground)).toBe(true);
        });

        it('should return false for a wall tile', () => {
            expect(gameMapValidationService.isLandTile(MapTerrainType.Wall)).toBe(false);
        });

        it('should return true for an ice tile', () => {
            expect(gameMapValidationService.isLandTile(MapTerrainType.Ice)).toBe(true);
        });

        it('should return true for a water tile', () => {
            expect(gameMapValidationService.isLandTile(MapTerrainType.Water)).toBe(true);
        });
    });

    describe('isstartPointsCountValid', () => {
        it('should return true if the number of start points is correct', () => {
            expect(
                gameMapValidationService.isStartPointsCountValid(generateMapObject(VALID_COORDINATES, MapObjectType.StartPoint), MapSize.Size10X10),
            ).toBe(true);
        });

        it('should return false if there are still start points to be placed', () => {
            expect(
                gameMapValidationService.isStartPointsCountValid(generateMapObject(VALID_COORDINATES, MapObjectType.StartPoint), MapSize.Size15X15),
            ).toBe(false);
        });

        it('should return false if there are duplicate start points', () => {
            expect(
                gameMapValidationService.isStartPointsCountValid(
                    generateMapObject(DUPLICATE_COORDINATES, MapObjectType.StartPoint),
                    MapSize.Size10X10,
                ),
            ).toBe(false);
        });
    });

    describe('arestartPointsPlacementValid', () => {
        it('should return true if all start points are on terrain', () => {
            expect(
                gameMapValidationService.areStartPointsPlacementValid(generateMapObject(VALID_COORDINATES, MapObjectType.StartPoint), GROUND_MAP),
            ).toBe(true);
        });

        it('should return false if a start point is not on terrain', () => {
            expect(
                gameMapValidationService.areStartPointsPlacementValid(generateMapObject(VALID_COORDINATES, MapObjectType.StartPoint), WALL_MAP),
            ).toBe(false);
        });
    });

    describe('isCoordinateInMap', () => {
        it('should return true for a coordinate in the map', () => {
            expect(gameMapValidationService.isCoordinateInMap(GROUND_MAP, VALID_COORDINATES[0])).toBe(true);
        });

        it('should return false for an out of bounds coordinate', () => {
            expect(gameMapValidationService.isCoordinateInMap(GROUND_MAP, OUT_OF_BOUNDS_COORDINATES[0])).toBe(false);
        });

        it('should return false for a negative coordinate', () => {
            expect(gameMapValidationService.isCoordinateInMap(GROUND_MAP, NEGATIVE_COORDINATES[0])).toBe(false);
        });

        it('should return false for a floating point coordinate', () => {
            expect(gameMapValidationService.isCoordinateInMap(GROUND_MAP, NON_INTEGER_COORDINATES[0])).toBe(false);
        });
    });

    describe('isPassableTile', () => {
        it('should return true for a ground tile', () => {
            expect(gameMapValidationService.isPassableTile(MapTerrainType.Ground)).toBe(true);
        });

        it('should return false for a wall tile', () => {
            expect(gameMapValidationService.isPassableTile(MapTerrainType.Wall)).toBe(false);
        });

        it('should return true for a ice tile', () => {
            expect(gameMapValidationService.isPassableTile(MapTerrainType.Ice)).toBe(true);
        });

        it('should return true for a water tile', () => {
            expect(gameMapValidationService.isPassableTile(MapTerrainType.Water)).toBe(true);
        });
    });

    describe('isGameMapConnected', () => {
        it('should return true for a connected map', () => {
            expect(gameMapValidationService.isGameMapConnected(GROUND_MAP)).toBe(true);
        });

        it('should return false for a disconnected map', () => {
            expect(gameMapValidationService.isGameMapConnected(DISCONNECTED_MAP)).toBe(false);
        });

        it('should return true for a map with no land tile', () => {
            expect(gameMapValidationService.isGameMapConnected(WALL_MAP)).toBe(true);
        });
    });
});
