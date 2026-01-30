import { Test } from '@nestjs/testing';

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
    [0, -1, 0, -1, 0, -1, 0, -1, 0, -1],
    [-1, 0, -1, 0, -1, 0, -1, 0, -1, 0],
    [0, -1, 0, -1, 0, -1, 0, -1, 0, -1],
    [-1, 0, -1, 0, -1, 0, -1, 0, -1, 0],
    [0, -1, 0, -1, 0, -1, 0, -1, 0, -1],
    [-1, 0, -1, 0, -1, 0, -1, 0, -1, 0],
    [0, -1, 0, -1, 0, -1, 0, -1, 0, -1],
    [-1, 0, -1, 0, -1, 0, -1, 0, -1, 0],
    [0, -1, 0, -1, 0, -1, 0, -1, 0, -1],
    [-1, 0, -1, 0, -1, 0, -1, 0, -1, 0],
];

const STARTING_POINTS: Coordinate[] = [
    { x: 0, y: 0 },
    { x: 1, y: 1 },
];

const INVALID_STARTING_POINTS: Coordinate[] = [
    { x: 67, y: 67 },
    { x: 21, y: 21 },
];

describe('GameMapValidationService', () => {
    let gameMapValidationService: GameMapValidationService;

    beforeAll(async () => {
        const module = await Test.createTestingModule({
            providers: [GameMapValidationService],
        }).compile();

        gameMapValidationService = module.get<GameMapValidationService>(GameMapValidationService);
    });

    describe('validateGameMap', () => {
        let validGameMap: CreateGameMapDto;

        beforeEach(() => {
            validGameMap = {
                name: 'Valid Map',
                description: 'Valid Description',
                mapSize: MapSize.SIZE_10X10,
                gameType: GameType.CLASSIC,
                tiles: GROUND_MAP,
                startPoints: STARTING_POINTS,
                flags: [],
            };
        });

        it('should return empty array for a valid game map', () => {
            expect(gameMapValidationService.validateGameMap(validGameMap)).toEqual([]);
        });

        it('should return error when description is invalid', () => {
            validGameMap.description = '';
            const errors = gameMapValidationService.validateGameMap(validGameMap);
            expect(errors).toContain(GameMapValidationService.errorDescriptionInvalid);
        });

        it('should return error when surface ratio is invalid', () => {
            validGameMap.tiles = WALL_MAP;

            const errors = gameMapValidationService.validateGameMap(validGameMap);
            expect(errors).toContain(GameMapValidationService.getRatioError(MINIMAL_LAND_TILE_RATIO));
        });

        it('should return error when map is not connected', () => {
            validGameMap.tiles = DISCONNECTED_MAP;
            const errors = gameMapValidationService.validateGameMap(validGameMap);
            expect(errors).toContain(GameMapValidationService.errorMapNotConnected);
        });

        it('should return error when starting points count is wrong', () => {
            validGameMap.startPoints = [];
            const errors = gameMapValidationService.validateGameMap(validGameMap);
            expect(errors).toContain(GameMapValidationService.getStartPointsCountError(MAP_SIZES_INFOS[MapSize.SIZE_10X10].maxStartPoints));
        });

        it('should return error when starting points are not on terrain', () => {
            validGameMap.startPoints = INVALID_STARTING_POINTS;
            const errors = gameMapValidationService.validateGameMap(validGameMap);
            expect(errors).toContain(GameMapValidationService.errorStartPointNotOnTerrain);
        });

        it('should return multiple errors when multiple validations fail', () => {
            validGameMap.description = '';
            validGameMap.tiles = WALL_MAP;
            const errors = gameMapValidationService.validateGameMap(validGameMap);
            expect(errors.length).toBeGreaterThan(1);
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
        it('should return false for an empty tile', () => {
            expect(gameMapValidationService.isLandTile(TileType.EMPTY)).toBe(false);
        });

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

    describe('checkStartingPointsCount', () => {
        it('should return true if all starting points have been placed', () => {
            expect(gameMapValidationService.checkStartingPointsCount(STARTING_POINTS, MapSize.SIZE_10X10)).toBe(true);
        });

        it('should return false if there are still starting points to be placed', () => {
            expect(gameMapValidationService.checkStartingPointsCount(STARTING_POINTS, MapSize.SIZE_15X15)).toBe(false);
        });
    });

    describe('areStartingPointsOnTerrain', () => {
        it('should return true for starting points on terrain', () => {
            expect(gameMapValidationService.areStartingPointsOnTerrain(STARTING_POINTS, GROUND_MAP)).toBe(true);
        });

        it('should return false for starting points not on terrain', () => {
            expect(gameMapValidationService.areStartingPointsOnTerrain(STARTING_POINTS, WALL_MAP)).toBe(false);
        });

        it('should return false for out of bounds starting points', () => {
            expect(gameMapValidationService.areStartingPointsOnTerrain(INVALID_STARTING_POINTS, GROUND_MAP)).toBe(false);
        });
    });

    describe('isCoordinateInMap', () => {
        it('should return true for a coordinate in the map', () => {
            expect(gameMapValidationService.isCoordinateInMap(GROUND_MAP, 0, 0)).toBe(true);
        });

        it('should return false for a coordinate not in the map', () => {
            // eslint-disable-next-line @typescript-eslint/no-magic-numbers
            expect(gameMapValidationService.isCoordinateInMap(GROUND_MAP, 67, 420)).toBe(false);
        });
    });

    describe('isPassableTile', () => {
        it('should return false for an empty tile', () => {
            expect(gameMapValidationService.isPassableTile(TileType.EMPTY)).toBe(false);
        });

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

        it('should return true for a connected map', () => {
            expect(gameMapValidationService.isGameMapConnected(HALF_LAND_MAP)).toBe(true);
        });

        it('should return true for a map with no land tile', () => {
            expect(gameMapValidationService.isGameMapConnected(WALL_MAP)).toBe(true);
        });
    });
});
