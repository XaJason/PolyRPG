/**
 * TEST STRATEGY
 * Stateless logic verification
 *
 * EDGE CASES
 * - Empty or whitespace-only description: they are considered invalid as they're visually identical to no description
 * - Exact boundary surface ratio: confirms the comparison operator is correct
 * - Map full of walls: since there are no land tiles, all land tiles are accessible which means the traversal algorithm should not fail
 * - Out of bounds coordinates: no coordinate should be outside the map
 * - Floating point coordinates: no coordinate should be a floating point number
 * - Spawn points not on terrain: no spawn point should be on a wall or a door
 * - Duplicate spawn points: no spawn point should be duplicated
 */

import { CreateGameMapDto } from '@app/model/dto/game-map/create-game-map.dto';
import { GameType } from '@common/enum/game-type.enum';

import { MAP_SIZES_INFOS } from '@common/constants';
import { MapSize } from '@common/enum/map-size.enum';
import { TileType } from '@common/enum/tile-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMapValidationService } from './game-map-validation.service';

const MINIMAL_LAND_TILE_RATIO = 0.5;
const WALL_MAP: TileType[][] = [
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
];

const GROUND_MAP: TileType[][] = [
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
];

const HALF_LAND_MAP: TileType[][] = [
    [2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
    [2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
    [2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
    [2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
    [2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
    [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
];

const DISCONNECTED_MAP: TileType[][] = [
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
];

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

describe('GameMapValidationService', () => {
    const gameMapValidationService = new GameMapValidationService();

    // AI Usage Declaration: describe block generated with Google Antigravity Agent Fast Gemini 3 Pro (High)
    describe('validateGameMap', () => {
        let validGameMap: CreateGameMapDto;

        beforeEach(() => {
            validGameMap = {
                name: 'Valid Map',
                description: 'Valid Description',
                mapSize: MapSize.SIZE_10X10,
                gameType: GameType.CLASSIC,
                tiles: GROUND_MAP,
                startPoints: VALID_COORDINATES,
            };
        });

        it('should return null for a valid game map', () => {
            expect(gameMapValidationService.validateGameMap(validGameMap)).toBeNull();
        });

        it('should return error when description is invalid', () => {
            validGameMap.description = '';
            const errors = gameMapValidationService.validateGameMap(validGameMap);
            expect(errors.messages).toContain(GameMapValidationService.errorDescriptionInvalid);
        });

        it('should return error when surface ratio is invalid', () => {
            validGameMap.tiles = WALL_MAP;
            const errors = gameMapValidationService.validateGameMap(validGameMap);
            expect(errors.messages).toContain(GameMapValidationService.getRatioError(MINIMAL_LAND_TILE_RATIO));
        });

        it('should return error when map is not connected', () => {
            validGameMap.tiles = DISCONNECTED_MAP;
            const errors = gameMapValidationService.validateGameMap(validGameMap);
            expect(errors.messages).toContain(GameMapValidationService.errorMapNotConnected);
        });

        it('should return error when spawn points count is wrong', () => {
            validGameMap.startPoints = [];
            const errors = gameMapValidationService.validateGameMap(validGameMap);
            expect(errors.messages).toContain(GameMapValidationService.getSpawnPointsCountError(MAP_SIZES_INFOS[MapSize.SIZE_10X10].maxStartPoints));
        });

        it('should return error when spawn points are not on terrain', () => {
            validGameMap.startPoints = OUT_OF_BOUNDS_COORDINATES;
            const errors = gameMapValidationService.validateGameMap(validGameMap);
            expect(errors.messages).toContain(GameMapValidationService.errorInvalidSpawnPointPlacement);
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
            expect(gameMapValidationService.isLandTile(TileType.GROUND)).toBe(true);
        });

        it('should return false for a wall tile', () => {
            expect(gameMapValidationService.isLandTile(TileType.WALL)).toBe(false);
        });
        it('should return false for a door tile', () => {
            expect(gameMapValidationService.isLandTile(TileType.DOOR)).toBe(false);
        });

        it('should return true for an ice tile', () => {
            expect(gameMapValidationService.isLandTile(TileType.ICE)).toBe(true);
        });

        it('should return true for a water tile', () => {
            expect(gameMapValidationService.isLandTile(TileType.WATER)).toBe(true);
        });
    });

    describe('isSpawnPointsCountValid', () => {
        it('should return true if the number of spawn points is correct', () => {
            expect(gameMapValidationService.isSpawnPointsCountValid(VALID_COORDINATES, MapSize.SIZE_10X10)).toBe(true);
        });

        it('should return false if there are still spawn points to be placed', () => {
            expect(gameMapValidationService.isSpawnPointsCountValid(VALID_COORDINATES, MapSize.SIZE_15X15)).toBe(false);
        });

        it('should return false if there are duplicate spawn points', () => {
            expect(gameMapValidationService.isSpawnPointsCountValid(DUPLICATE_COORDINATES, MapSize.SIZE_10X10)).toBe(false);
        });
    });

    describe('areSpawnPointsPlacementValid', () => {
        it('should return true if all spawn points are on terrain', () => {
            expect(gameMapValidationService.areSpawnPointsPlacementValid(VALID_COORDINATES, GROUND_MAP)).toBe(true);
        });

        it('should return false if a spawn point is not on terrain', () => {
            expect(gameMapValidationService.areSpawnPointsPlacementValid(VALID_COORDINATES, WALL_MAP)).toBe(false);
        });

        it('should return false for out of bounds spawn points', () => {
            expect(gameMapValidationService.areSpawnPointsPlacementValid(OUT_OF_BOUNDS_COORDINATES, GROUND_MAP)).toBe(false);
        });

        it('should return false for spawn points with negative coordinates', () => {
            expect(gameMapValidationService.areSpawnPointsPlacementValid(NEGATIVE_COORDINATES, GROUND_MAP)).toBe(false);
        });

        it('should return false for spawn points with floating point coordinates', () => {
            expect(gameMapValidationService.areSpawnPointsPlacementValid(NON_INTEGER_COORDINATES, GROUND_MAP)).toBe(false);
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
            expect(gameMapValidationService.isPassableTile(TileType.GROUND)).toBe(true);
        });

        it('should return false for a wall tile', () => {
            expect(gameMapValidationService.isPassableTile(TileType.WALL)).toBe(false);
        });

        it('should return true for a door tile', () => {
            expect(gameMapValidationService.isPassableTile(TileType.DOOR)).toBe(true);
        });

        it('should return true for a ice tile', () => {
            expect(gameMapValidationService.isPassableTile(TileType.ICE)).toBe(true);
        });

        it('should return true for a water tile', () => {
            expect(gameMapValidationService.isPassableTile(TileType.WATER)).toBe(true);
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
