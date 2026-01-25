/* eslint-disable @typescript-eslint/no-magic-numbers */
//TODO: Are we allowed to use magic numbers in tests?
import { Test } from '@nestjs/testing';

import { TileTypes } from '@app/model/enum/tile-types.enum';
import { Coordinate } from '@app/model/type/coordinate.type';
import { GameMapValidationService } from './game-map-validation.service';

describe('GameMapValidationService', () => {
    let gameMapValidationService: GameMapValidationService;

    beforeAll(async () => {
        const module = await Test.createTestingModule({
            providers: [GameMapValidationService],
        }).compile();

        gameMapValidationService = module.get<GameMapValidationService>(GameMapValidationService);
    });

    beforeEach(async () => {
        jest.restoreAllMocks();
    });

    it('should be defined', () => {
        expect(gameMapValidationService).toBeDefined();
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
            expect(gameMapValidationService.isLandTile(TileTypes.EMPTY)).toBe(false);
        });

        it('should return true for a ground tile', () => {
            expect(gameMapValidationService.isLandTile(TileTypes.GROUND)).toBe(true);
        });

        it('should return false for a wall tile', () => {
            expect(gameMapValidationService.isLandTile(TileTypes.WALL)).toBe(false);
        });
        it('should return false for a door tile', () => {
            expect(gameMapValidationService.isLandTile(TileTypes.DOOR)).toBe(false);
        });

        it('should return true for an ice tile', () => {
            expect(gameMapValidationService.isLandTile(TileTypes.ICE)).toBe(true);
        });

        it('should return true for a water tile', () => {
            expect(gameMapValidationService.isLandTile(TileTypes.WATER)).toBe(true);
        });
    });

    describe('areStartingPointsOnTerrain', () => {
        it('should return true for starting points on terrain', () => {
            expect(gameMapValidationService.areStartingPointsOnTerrain(STARTING_POINTS, GROUND_MAP)).toBe(true);
        });

        it('should return false for starting points not on terrain', () => {
            expect(gameMapValidationService.areStartingPointsOnTerrain(STARTING_POINTS, WALL_MAP)).toBe(false);
        });
    });

    describe('isCoordinateInMap', () => {
        it('should return true for a coordinate in the map', () => {
            expect(gameMapValidationService.isCoordinateInMap(GROUND_MAP, 0, 0)).toBe(true);
        });

        it('should return false for a coordinate not in the map', () => {
            expect(gameMapValidationService.isCoordinateInMap(GROUND_MAP, 10, 10)).toBe(false);
        });
    });

    describe('getLandTileCount', () => {
        it('should return the number of land tiles', () => {
            expect(gameMapValidationService.getLandTileCount(GROUND_MAP)).toBe(100);
        });

        it('should return the number of land tiles', () => {
            expect(gameMapValidationService.getLandTileCount(WALL_MAP)).toBe(0);
        });

        it('should return the number of land tiles', () => {
            expect(gameMapValidationService.getLandTileCount(HALF_LAND_MAP)).toBe(50);
        });
    });

    describe('isPassableTile', () => {
        it('should return false for an empty tile', () => {
            expect(gameMapValidationService.isPassableTile(TileTypes.EMPTY)).toBe(false);
        });

        it('should return true for a ground tile', () => {
            expect(gameMapValidationService.isPassableTile(TileTypes.GROUND)).toBe(true);
        });

        it('should return false for a wall tile', () => {
            expect(gameMapValidationService.isPassableTile(TileTypes.WALL)).toBe(false);
        });

        it('should return true for a door tile', () => {
            expect(gameMapValidationService.isPassableTile(TileTypes.DOOR)).toBe(true);
        });

        it('should return true for a ice tile', () => {
            expect(gameMapValidationService.isPassableTile(TileTypes.ICE)).toBe(true);
        });

        it('should return true for a water tile', () => {
            expect(gameMapValidationService.isPassableTile(TileTypes.WATER)).toBe(true);
        });
    });

    describe('findFirstLandTile', () => {
        it('should return the first land tile', () => {
            expect(gameMapValidationService.findFirstLandTile(GROUND_MAP)).toEqual({ x: 0, y: 0 });
        });

        it('should return null if no land tile is found', () => {
            expect(gameMapValidationService.findFirstLandTile(WALL_MAP)).toEqual({ x: -1, y: -1 });
        });

        it('should return the first land tile', () => {
            expect(gameMapValidationService.findFirstLandTile(HALF_LAND_MAP)).toEqual({ x: 0, y: 5 });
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
    });

    const WALL_MAP: TileTypes[][] = [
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

    const GROUND_MAP: TileTypes[][] = [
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

    const HALF_LAND_MAP: TileTypes[][] = [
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

    const DISCONNECTED_MAP: TileTypes[][] = [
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
});
