/**
 * TEST STRATEGY
 * Stateless logic verification
 *
 * EDGE CASES:
 * - Invalid MongoDB IDs
 * - Non-existent game maps (NOT_FOUND)
 * - Duplicate names (CONFLICT)
 * - Validation errors
 * - Database errors
 * - Image to large
 * - Description too long
 * - Name too long
 */

/* eslint-disable max-lines -- The game map service has a lot of tests to do */
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { GameMapService } from './game-map.service';

import { GameMap } from '@app/model/database/game-map';
import { CreateGameMapDto } from '@app/model/dto/game-map/create-game-map.dto';
import { GeneralGateway } from '@app/gateways/general/general.gateway';
import { GameMap, GameMapDocument, gameMapSchema } from '@app/model/database/game-map';
import { GameMapDto } from '@app/model/dto/game-map/game-map.dto';
import { GameMapPreviewResponseDto, MAX_PREVIEW_IMAGE_SIZE_BYTES } from '@app/model/dto/game-map/preview-game-map.dto';
import { UpdateGameMapDto } from '@app/model/dto/game-map/update-game-map.dto';
import { ErrorSchema } from '@app/model/schema/error.schema';
import { GameMapValidationService } from '@app/services/game-map/game-map-validation.service';
import { DEFAULT_TILE_TYPE, DESCRIPTION_MAX_LENGTH, MAP_SIZES_INFOS, NAME_MAX_LENGTH } from '@common/constants';
import { ErrorType } from '@common/enum/error-type.enum';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { TileType } from '@common/enum/tile-type.enum';
import { GameMapFilters } from '@common/interface/game-map.interface';
import { GameMapInfoDto } from '@app/model/dto/game-map/game-map-info.dto';

import * as classTransformer from 'class-transformer';
import * as classValidator from 'class-validator';
import mongoose from 'mongoose';

const RANDOM_BOOLEAN_THRESHOLD = 0.5;

const getFakeGameMap = (): GameMap => {
    const gameType: GameType = getRandomGameType();
    const flags = gameType === GameType.CTF ? [{ x: 0, y: 1 }] : [];
    return {
        name: getRandomString(),
        description: getRandomString(),
        mapSize: getRandomMapSize(),
        gameType,
        isVisible: Math.random() < RANDOM_BOOLEAN_THRESHOLD,
        tiles: [
            [0, 1],
            [1, 0],
        ],
        startPoints: [{ x: 0, y: 0 }],
        flags,
        previewImage: '',
    };
};

const getFakeCreateGameMapDto = (): CreateGameMapDto => {
    const gameType: GameType = getRandomGameType();
    const flags = gameType === GameType.CTF ? [{ x: 0, y: 1 }] : [];
    return {
        name: getRandomString(),
        description: getRandomString(),
        mapSize: MapSize.SIZE_10X10,
        gameType,
        tiles: Array.from({ length: 10 }, () => Array.from({ length: 10 }, () => TileType.GROUND)),
        startPoints: [
            { x: 0, y: 0 },
            { x: 1, y: 1 },
        ],
        flags,
    };
};

const getFakeGameMapDto = (): GameMapDto => {
    const fakeMap = getFakeGameMap();
    return {
        ...fakeMap,
        id: getRandomId(),
        lastModified: new Date(),
    } as GameMapDto;
};

const BASE_36 = 36;
const getRandomString = (): string => (Math.random() + 1).toString(BASE_36).substring(2);
const getRandom64String = (length: number): string => {
    let randomString = '';
    while (randomString.length < length) {
        randomString += (Math.random() + 1).toString(BASE_36).substring(2);
    }
    return Buffer.from(randomString).toString('base64');
};
const getRandomMapSize = (): MapSize => {
    const sizes = Object.values(MapSize);
    const randomIndex = Math.floor(Math.random() * sizes.length);
    return sizes[randomIndex];
};
const getRandomGameType = (): GameType => {
    const types = Object.values(GameType);
    const randomIndex = Math.floor(Math.random() * types.length);
    return Object.values(GameType)[randomIndex];
};
const getRandomId = (): string => new mongoose.Types.ObjectId().toString();

const VALID_BASE64_IMAGE = 'data:image/png;base64,' + getRandom64String(MAX_PREVIEW_IMAGE_SIZE_BYTES / 2);
const getInvalidBase64Image = (): string => {
    const excessiveLength = MAX_PREVIEW_IMAGE_SIZE_BYTES + 1;
    return 'data:image/png;base64,' + getRandom64String(excessiveLength);
};

describe('GameMapService', () => {
    let service: GameMapService;
    let plainToInstance: jest.SpyInstance<typeof classTransformer.plainToInstance>;
    let validate: jest.SpyInstance<typeof classValidator.validate>;

    const mockLean = jest.fn();
    const mockGameMapModel = {
        find: jest.fn(() => ({ lean: mockLean })),
        findOne: jest.fn(() => ({ lean: mockLean })),
        create: jest.fn(),
        updateOne: jest.fn(),
        deleteOne: jest.fn(),
    };

    const mockValidationService = {
        validateGameMap: jest.fn(),
    };

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                GameMapService,
                {
                    provide: getModelToken(GameMap.name),
                    useValue: mockGameMapModel,
                },
                {
                    provide: GameMapValidationService,
                    useValue: mockValidationService,
                },
            ],
        }).compile();

        service = module.get<GameMapService>(GameMapService);
        plainToInstance = jest.spyOn(classTransformer, 'plainToInstance') as unknown as jest.SpyInstance<typeof classTransformer.plainToInstance>;
        validate = jest.spyOn(classValidator, 'validate') as unknown as jest.SpyInstance<typeof classValidator.validate>;

        jest.clearAllMocks();
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('getAllGameMaps', () => {
        it('should return all game maps from the database', async () => {
            const mockMaps = [getFakeGameMap(), getFakeGameMap()];
            mockLean.mockResolvedValue(mockMaps);

            const result = await service.getAllGameMaps();

            expect(mockGameMapModel.find).toHaveBeenCalledWith({});
            expect(plainToInstance).toHaveBeenCalledWith(GameMapInfoDto, mockMaps, { excludeExtraneousValues: true });
            expect(result).toHaveLength(2);
        });

        it('should return empty array when no game maps exist', async () => {
            mockLean.mockResolvedValue([]);

            const result = await service.getAllGameMaps();

            expect(result).toHaveLength(0);
        });

        it('should reject when database query fails', async () => {
            mockLean.mockRejectedValue(new Error('DB Error'));

            await expect(service.getAllGameMaps()).rejects.toContain('Failed to get game maps');
        });
    });

    describe('getGameMap', () => {
        it('should reject with VALIDATION error for invalid MongoDB ID', async () => {
            await expect(service.getGameMap('invalid-id')).rejects.toEqual({
                type: ErrorType.VALIDATION,
                message: GameMapService.badMapIdFormatMessage,
            } as ErrorSchema);
        });

        it('should return game map for valid ID', async () => {
            const validId = getRandomId();
            const mockMap = getFakeGameMap();
            mockLean.mockResolvedValue(mockMap);

            const result = await service.getGameMap(validId);

            expect(mockGameMapModel.findOne).toHaveBeenCalledWith({ _id: validId });
            expect(plainToInstance).toHaveBeenCalledWith(GameMapDto, mockMap, { excludeExtraneousValues: true });
            expect(result).toBeDefined();
        });

        it('should return null when game map is not found', async () => {
            const validId = getRandomId();
            mockLean.mockResolvedValue(null);

            const result = await service.getGameMap(validId);

            expect(result).toBeNull();
        });

        it('should reject when database query fails', async () => {
            const validId = getRandomId();
            mockLean.mockRejectedValue(new Error('DB Error'));

            await expect(service.getGameMap(validId)).rejects.toContain('Failed to get game map');
        });
    });

    describe('getGameMapByName', () => {
        it('should return game map when found by name', async () => {
            const mockMap = getFakeGameMap();
            mockLean.mockResolvedValue(mockMap);

            const result = await service.getGameMapByName(mockMap.name);

            expect(mockGameMapModel.findOne).toHaveBeenCalledWith({ name: mockMap.name });
            expect(plainToInstance).toHaveBeenCalledWith(GameMapDto, mockMap, { excludeExtraneousValues: true });
            expect(result).toBeDefined();
        });

        it('should return null when game map is not found', async () => {
            mockLean.mockResolvedValue(null);

            const result = await service.getGameMapByName('non-existent');

            expect(result).toBeNull();
        });

        it('should reject when database query fails', async () => {
            mockLean.mockRejectedValue(new Error('DB Error'));

            await expect(service.getGameMapByName('test')).rejects.toContain('Failed to get game map by name');
        });
    });

    describe('getTemplateGameMap', () => {
        // AI Usage Declaration (used to generate all combinations of map sizes and game types)
        it.each(Object.values(MapSize).flatMap((mapSize) => Object.values(GameType).map((gameType) => [mapSize, gameType])))(
            'should return a template for %s map size and %s game type',
            async (mapSize: MapSize, gameType: GameType) => {
                const result = await service.getTemplateGameMap(mapSize, gameType);

                expect(result.mapSize).toBe(mapSize);
                expect(result.gameType).toBe(gameType);
                expect(result.tiles).toHaveLength(MAP_SIZES_INFOS[mapSize].size);
                expect(result.tiles[0]).toHaveLength(MAP_SIZES_INFOS[mapSize].size);
                expect(result.tiles.every((row) => row.every((tile) => tile === DEFAULT_TILE_TYPE))).toBe(true);
            },
        );

        it('should reject with VALIDATION error for invalid map size', async () => {
            const invalidSize = 'INVALID_SIZE' as MapSize;

            await expect(service.getTemplateGameMap(invalidSize, GameType.CLASSIC)).rejects.toEqual({
                type: ErrorType.VALIDATION,
                message: GameMapService.invalidMapSizeMessage(invalidSize),
            } as ErrorSchema);
        });
    });

    describe('addGameMap', () => {
        it('should create and return ID when game map is valid', async () => {
            const createDto = getFakeCreateGameMapDto();
            const createdId = getRandomId();

            mockValidationService.validateGameMap.mockReturnValue(null);
            mockLean.mockResolvedValue(null); // No existing map with same name
            mockGameMapModel.create.mockResolvedValue({ _id: createdId });

            const result = await service.addGameMap(createDto);

            expect(mockGameMapModel.create).toHaveBeenCalledWith(expect.objectContaining(createDto));
            expect(result).toBe(createdId);
        });

        it('should validate dto from provided gameMapDto before creation', async () => {
            const createDto = getFakeCreateGameMapDto();

            mockValidationService.validateGameMap.mockReturnValue(null);
            mockLean.mockResolvedValue(null); // No existing map with same name
            mockGameMapModel.create.mockResolvedValue({ _id: getRandomId() });

            await service.addGameMap(createDto);

            expect(plainToInstance).toHaveBeenCalledWith(CreateGameMapDto, createDto, { excludeExtraneousValues: true });
            expect(validate).toHaveBeenCalled();
        });

        it('should set by default the created game map as not visible', async () => {
            const createDto = getFakeCreateGameMapDto();
            const createdId = getRandomId();

            mockValidationService.validateGameMap.mockReturnValue(null);
            mockLean.mockResolvedValue(null); // No existing map with same name
            mockGameMapModel.create.mockResolvedValue({ _id: createdId });

            await service.addGameMap(createDto);

            expect(mockGameMapModel.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    ...createDto,
                    isVisible: false,
                }),
            );
        });

        it('should set by default the lastModified field to current date', async () => {
            const createDto = getFakeCreateGameMapDto();
            const createdId = getRandomId();
            const fakeDate = new Date();

            mockValidationService.validateGameMap.mockReturnValue(null);
            mockLean.mockResolvedValue(null); // No existing map with same name
            mockGameMapModel.create.mockResolvedValue({ _id: createdId });

            jest.useFakeTimers().setSystemTime(fakeDate);

            await service.addGameMap(createDto);

            expect(mockGameMapModel.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    ...createDto,
                    lastModified: fakeDate,
                }),
            );

            jest.useRealTimers();
        });

        it('should reject with CONFLICT when map name already exists', async () => {
            const createDto = getFakeCreateGameMapDto();
            const existingMap = getFakeGameMapDto();

            mockValidationService.validateGameMap.mockReturnValue(null);
            mockLean.mockResolvedValue(existingMap);

            await expect(service.addGameMap(createDto)).rejects.toEqual({
                type: ErrorType.CONFLICT,
                message: GameMapService.duplicateGameMapNameMessage,
            } as ErrorSchema);

            expect(mockGameMapModel.create).not.toHaveBeenCalled();
        });

        it('should reject with validation errors from validation service', async () => {
            const createDto = getFakeCreateGameMapDto();
            const validationError: ErrorSchema = {
                type: ErrorType.VALIDATION,
                messages: ['Validation failed'],
            };

            mockValidationService.validateGameMap.mockReturnValue(validationError);

            await expect(service.addGameMap(createDto)).rejects.toEqual(validationError);

            expect(mockGameMapModel.create).not.toHaveBeenCalled();
        });

        it('should reject with DTO validation errors for invalid DTO', async () => {
            const invalidDto = {
                name: '',
                description: '',
                mapSize: 'invalid' as MapSize,
                gameType: 'invalid' as GameType,
                tiles: [],
                startPoints: [],
            } as CreateGameMapDto;

            await expect(service.addGameMap(invalidDto)).rejects.toMatchObject({
                type: ErrorType.VALIDATION,
            });

            expect(mockGameMapModel.create).not.toHaveBeenCalled();
        });

        it('should reject when database create fails', async () => {
            const createDto = getFakeCreateGameMapDto();

            mockValidationService.validateGameMap.mockReturnValue(null);
            mockLean.mockResolvedValue(null);
            mockGameMapModel.create.mockRejectedValue(new Error('DB Error'));

            await expect(service.addGameMap(createDto)).rejects.toContain('Failed to insert game map');
        });

        it('should reject when name is too long', async () => {
            const createDto = getFakeCreateGameMapDto();
            createDto.name = getRandomString().repeat(NAME_MAX_LENGTH);

            await expect(service.addGameMap(createDto)).rejects.toMatchObject({
                type: ErrorType.VALIDATION,
            });

            expect(mockGameMapModel.create).not.toHaveBeenCalled();
        });

        it('should reject when description is too long', async () => {
            const createDto = getFakeCreateGameMapDto();
            createDto.description = getRandomString().repeat(DESCRIPTION_MAX_LENGTH + 1);

            await expect(service.addGameMap(createDto)).rejects.toMatchObject({
                type: ErrorType.VALIDATION,
            });

            expect(mockGameMapModel.create).not.toHaveBeenCalled();
        });
    });

    describe('deleteGameMap', () => {
        it('should delete game map successfully', async () => {
            const validId = getRandomId();
            mockGameMapModel.deleteOne.mockResolvedValue({ deletedCount: 1 });

            await expect(service.deleteGameMap(validId)).resolves.not.toThrow();
            expect(mockGameMapModel.deleteOne).toHaveBeenCalledWith({ _id: validId });
        });

        it('should reject with VALIDATION error for invalid MongoDB ID', async () => {
            await expect(service.deleteGameMap('invalid-id')).rejects.toEqual({
                type: ErrorType.VALIDATION,
                message: GameMapService.badMapIdFormatMessage,
            } as ErrorSchema);

            expect(mockGameMapModel.deleteOne).not.toHaveBeenCalled();
        });

        it('should reject with NOT_FOUND when map does not exist', async () => {
            const validId = getRandomId();
            mockGameMapModel.deleteOne.mockResolvedValue({ deletedCount: 0 });

            await expect(service.deleteGameMap(validId)).rejects.toEqual({
                type: ErrorType.NOT_FOUND,
                message: GameMapService.gameMapNotFoundMessage,
            } as ErrorSchema);

            expect(mockGameMapModel.deleteOne).toHaveBeenCalledWith({ _id: validId });
        });

        it('should reject when database delete fails', async () => {
            const validId = getRandomId();
            mockGameMapModel.deleteOne.mockRejectedValue(new Error('DB Error'));

            await expect(service.deleteGameMap(validId)).rejects.toContain('Failed to delete game map');
        });
    });

    describe('setGameMapVisibility', () => {
        it.each([true, false])('should update visibility successfully', async (isVisible) => {
            const validId = getRandomId();
            mockGameMapModel.updateOne.mockResolvedValue({ matchedCount: 1 });

            await expect(service.setGameMapVisibility(validId, isVisible)).resolves.not.toThrow();
            expect(mockGameMapModel.updateOne).toHaveBeenCalledWith({ _id: validId }, { isVisible });
        });

        it('should reject with VALIDATION error for invalid MongoDB ID', async () => {
            await expect(service.setGameMapVisibility('invalid-id', true)).rejects.toEqual({
                type: ErrorType.VALIDATION,
                message: GameMapService.badMapIdFormatMessage,
            } as ErrorSchema);

            expect(mockGameMapModel.updateOne).not.toHaveBeenCalled();
        });

        it('should reject with NOT_FOUND when map does not exist', async () => {
            const validId = getRandomId();
            mockGameMapModel.updateOne.mockResolvedValue({ matchedCount: 0 });

            await expect(service.setGameMapVisibility(validId, true)).rejects.toEqual({
                type: ErrorType.NOT_FOUND,
                message: GameMapService.gameMapNotFoundMessage,
            } as ErrorSchema);

            expect(mockGameMapModel.updateOne).toHaveBeenCalledWith({ _id: validId }, { isVisible: true });
        });

        it('should reject when database update fails', async () => {
            const validId = getRandomId();
            mockGameMapModel.updateOne.mockRejectedValue(new Error('DB Error'));

            await expect(service.setGameMapVisibility(validId, true)).rejects.toContain('Failed to change game map visibility');
        });
    });

    describe('modifyGameMap', () => {
        it('should update game map successfully', async () => {
            const existingMap = getFakeGameMapDto();
            const updateDto: UpdateGameMapDto = {
                id: existingMap.id,
                name: 'Updated Name',
                description: 'Updated Description',
            };

            mockLean.mockResolvedValue(existingMap);
            mockValidationService.validateGameMap.mockReturnValue(null);
            mockGameMapModel.updateOne.mockResolvedValue({ matchedCount: 1 });

            await expect(service.modifyGameMap(updateDto)).resolves.not.toThrow();
            expect(mockGameMapModel.updateOne).toHaveBeenCalledWith({ _id: existingMap.id }, expect.objectContaining(updateDto));
        });

        it('should reject if dto validation fails', async () => {
            const existingMap = getFakeGameMapDto();
            const updateDto: UpdateGameMapDto = {
                id: existingMap.id,
                startPoints: 'invalid' as unknown as { x: number; y: number }[],
            };

            await expect(service.modifyGameMap(updateDto)).rejects.toMatchObject({
                type: ErrorType.VALIDATION,
            });

            expect(plainToInstance).toHaveBeenCalledWith(UpdateGameMapDto, updateDto, { excludeExtraneousValues: true });
            expect(validate).toHaveBeenCalled();
            expect(mockValidationService.validateGameMap).not.toHaveBeenCalled();
            expect(mockGameMapModel.updateOne).not.toHaveBeenCalled();
        });

        it('should reject if game map does not exist', async () => {
            const updateDto: UpdateGameMapDto = {
                id: getRandomId(),
                name: 'Updated Name',
            };

            mockLean.mockResolvedValue(null);

            await expect(service.modifyGameMap(updateDto)).rejects.toEqual({
                type: ErrorType.NOT_FOUND,
                message: GameMapService.gameMapNotFoundMessage,
            } as ErrorSchema);
            expect(mockGameMapModel.updateOne).not.toHaveBeenCalled();
        });

        it('should reject if game map validation fails', async () => {
            const existingMap = getFakeGameMapDto();
            const updateDto: UpdateGameMapDto = {
                id: existingMap.id,
                name: 'Updated Name',
            };
            const validationError: ErrorSchema = {
                type: ErrorType.VALIDATION,
                messages: ['Validation failed'],
            };

            mockLean.mockResolvedValue(existingMap);
            mockValidationService.validateGameMap.mockReturnValue(validationError);

            await expect(service.modifyGameMap(updateDto)).rejects.toEqual(validationError);
            expect(mockValidationService.validateGameMap).toHaveBeenCalled();
            expect(mockGameMapModel.updateOne).not.toHaveBeenCalled();
        });

        it('should reject if updating to a duplicate name', async () => {
            const existingMap = getFakeGameMapDto();
            const updateDto: UpdateGameMapDto = {
                id: existingMap.id,
                name: 'Duplicate Name',
            };
            const anotherMap = getFakeGameMapDto();
            anotherMap.name = 'Duplicate Name';

            mockLean.mockResolvedValueOnce(existingMap); // For existence check
            mockLean.mockResolvedValueOnce(anotherMap); // For duplicate name check
            mockValidationService.validateGameMap.mockReturnValue(null);

            await expect(service.modifyGameMap(updateDto)).rejects.toEqual({
                type: ErrorType.CONFLICT,
                message: GameMapService.duplicateGameMapNameMessage,
            } as ErrorSchema);
            expect(mockGameMapModel.findOne).toHaveBeenCalledWith({ name: updateDto.name });
            expect(mockGameMapModel.updateOne).not.toHaveBeenCalled();
        });

        it('should set the modified game map as hidden', async () => {
            const existingMap = getFakeGameMapDto();
            existingMap.isVisible = true;
            const updateDto: UpdateGameMapDto = {
                id: existingMap.id,
                name: 'Updated Name',
            };

            mockLean.mockResolvedValue(existingMap);
            mockValidationService.validateGameMap.mockReturnValue(null);
            mockGameMapModel.updateOne.mockResolvedValue({ matchedCount: 1 });

            await service.modifyGameMap(updateDto);

            expect(mockGameMapModel.updateOne).toHaveBeenCalledWith(
                { _id: existingMap.id },
                expect.objectContaining({
                    isVisible: false,
                }),
            );
        });

        it('should update the lastModified date', async () => {
            const existingMap = getFakeGameMapDto();
            const updateDto: UpdateGameMapDto = {
                id: existingMap.id,
                name: 'Updated Name',
            };
            const fakeDate = new Date();

            mockLean.mockResolvedValue(existingMap);
            mockValidationService.validateGameMap.mockReturnValue(null);
            mockGameMapModel.updateOne.mockResolvedValue({ matchedCount: 1 });

            jest.useFakeTimers().setSystemTime(fakeDate);

            await service.modifyGameMap(updateDto);

            expect(mockGameMapModel.updateOne).toHaveBeenCalledWith(
                { _id: existingMap.id },
                expect.objectContaining({
                    lastModified: fakeDate,
                }),
            );

            jest.useRealTimers();
        });

        it('should reject with NOT_FOUND when database update affects no documents', async () => {
            const existingMap = getFakeGameMapDto();
            const updateDto: UpdateGameMapDto = {
                id: existingMap.id,
                name: 'Updated Name',
            };

            mockLean.mockResolvedValue(existingMap);
            mockValidationService.validateGameMap.mockReturnValue(null);
            mockGameMapModel.updateOne.mockResolvedValue({ matchedCount: 0 });

            await expect(service.modifyGameMap(updateDto)).rejects.toEqual({
                type: ErrorType.NOT_FOUND,
                message: GameMapService.gameMapNotFoundMessage,
            } as ErrorSchema);
            expect(mockGameMapModel.updateOne).toHaveBeenCalledWith({ _id: existingMap.id }, expect.any(Object));
        });

        it('should reject when database update fails', async () => {
            const existingMap = getFakeGameMapDto();
            const updateDto: UpdateGameMapDto = {
                id: existingMap.id,
                name: 'Updated Name',
            };

            mockLean.mockResolvedValue(existingMap);
            mockValidationService.validateGameMap.mockReturnValue(null);
            mockGameMapModel.updateOne.mockRejectedValue(new Error('DB Error'));

            await expect(service.modifyGameMap(updateDto)).rejects.toContain('Failed to modify game map');
        });

        it('should reject when name is too long', async () => {
            const existingMap = getFakeGameMapDto();
            const updateDto: UpdateGameMapDto = {
                id: existingMap.id,
                name: getRandomString().repeat(NAME_MAX_LENGTH),
            };

            await expect(service.modifyGameMap(updateDto)).rejects.toMatchObject({
                type: ErrorType.VALIDATION,
            });

            expect(mockGameMapModel.updateOne).not.toHaveBeenCalled();
        });

        it('should reject when description is too long', async () => {
            const existingMap = getFakeGameMapDto();
            const updateDto: UpdateGameMapDto = {
                id: existingMap.id,
                description: getRandomString().repeat(DESCRIPTION_MAX_LENGTH + 1),
            };

            await expect(service.modifyGameMap(updateDto)).rejects.toMatchObject({
                type: ErrorType.VALIDATION,
            });

            expect(mockGameMapModel.updateOne).not.toHaveBeenCalled();
        });
    });

    describe('setGameMapPreviewImage', () => {
        it('should set preview image successfully', async () => {
            const validId = getRandomId();
            const previewDto: GameMapPreviewResponseDto = {
                id: validId,
                previewImage: VALID_BASE64_IMAGE,
            };

            mockGameMapModel.updateOne.mockResolvedValue({ matchedCount: 1 });

            await expect(service.setGameMapPreviewImage(previewDto)).resolves.not.toThrow();
            expect(mockGameMapModel.updateOne).toHaveBeenCalledWith({ _id: validId }, { previewImage: previewDto.previewImage });
        });

        it('should reject with NOT_FOUND when map does not exist', async () => {
            const validId = getRandomId();
            const previewDto: GameMapPreviewResponseDto = {
                id: validId,
                previewImage: VALID_BASE64_IMAGE,
            };

            mockGameMapModel.updateOne.mockResolvedValue({ matchedCount: 0 });

            await expect(service.setGameMapPreviewImage(previewDto)).rejects.toEqual({
                type: ErrorType.NOT_FOUND,
                message: GameMapService.gameMapNotFoundMessage,
            } as ErrorSchema);
            expect(mockGameMapModel.updateOne).toHaveBeenCalledWith({ _id: validId }, { previewImage: previewDto.previewImage });
        });

        it('should reject with validation errors for invalid DTO', async () => {
            const invalidDto = {
                id: 'invalid-id',
                previewImage: '',
            } as GameMapPreviewResponseDto;

            await expect(service.setGameMapPreviewImage(invalidDto)).rejects.toMatchObject({
                type: ErrorType.VALIDATION,
            });
            expect(plainToInstance).toHaveBeenCalledWith(GameMapPreviewResponseDto, invalidDto, { excludeExtraneousValues: true });
            expect(validate).toHaveBeenCalled();
            expect(mockGameMapModel.updateOne).not.toHaveBeenCalled();
        });

        it('should reject if image is too large', async () => {
            const validId = getRandomId();
            const previewDto: GameMapPreviewResponseDto = {
                id: validId,
                previewImage: getInvalidBase64Image(),
            };

            await expect(service.setGameMapPreviewImage(previewDto)).rejects.toMatchObject({
                type: ErrorType.VALIDATION,
            });
            expect(mockGameMapModel.updateOne).not.toHaveBeenCalled();
        });

        it('should reject when database update fails', async () => {
            const validId = getRandomId();
            const previewDto: GameMapPreviewResponseDto = {
                id: validId,
                previewImage: VALID_BASE64_IMAGE,
            };

            mockGameMapModel.updateOne.mockRejectedValue(new Error('DB Error'));

            await expect(service.setGameMapPreviewImage(previewDto)).rejects.toMatch(/Failed to set preview image/);
        });
    });

    describe('getGameMapPreviewImage', () => {
        it('should return preview image when found', async () => {
            const validId = getRandomId();
            const mockMap = {
                ...getFakeGameMap(),
                _id: validId,
                previewImage: VALID_BASE64_IMAGE,
            };
            mockLean.mockResolvedValue(mockMap);

            const result = await service.getGameMapPreviewImage(validId);

            expect(mockGameMapModel.findOne).toHaveBeenCalledWith({ _id: validId });
            expect(plainToInstance).toHaveBeenCalledWith(GameMapPreviewResponseDto, mockMap, { excludeExtraneousValues: true });
            expect(result).toBeDefined();
            expect(result?.previewImage).toBe(mockMap.previewImage);
        });

        it('should reject with VALIDATION error for invalid MongoDB ID', async () => {
            await expect(service.getGameMapPreviewImage('invalid-id')).rejects.toEqual({
                type: ErrorType.VALIDATION,
                message: GameMapService.badMapIdFormatMessage,
            } as ErrorSchema);
            expect(mockGameMapModel.findOne).not.toHaveBeenCalled();
        });

        it('should reject with NOT_FOUND when map does not exist', async () => {
            const validId = getRandomId();
            mockLean.mockResolvedValue(null);

            await expect(service.getGameMapPreviewImage(validId)).rejects.toEqual({
                type: ErrorType.NOT_FOUND,
                message: GameMapService.gameMapNotFoundMessage,
            } as ErrorSchema);
            expect(mockGameMapModel.findOne).toHaveBeenCalledWith({ _id: validId });
        });

        it('should return null when map exists but has no preview image', async () => {
            const validId = getRandomId();
            const mockMap = {
                ...getFakeGameMap(),
                _id: validId,
                previewImage: null as unknown as string,
            };
            mockLean.mockResolvedValue(mockMap);

            const result = await service.getGameMapPreviewImage(validId);

            expect(mockGameMapModel.findOne).toHaveBeenCalledWith({ _id: validId });
            expect(result).toBeNull();
        });

        it('should reject when database query fails', async () => {
            const validId = getRandomId();
            mockLean.mockRejectedValue(new Error('DB Error'));

            await expect(service.getGameMapPreviewImage(validId)).rejects.toContain('Failed to get preview image');
        });
    });

    describe('getGameMapsByFilter', () => {
        it('should return filtered game maps by mapSize', async () => {
            const mockMaps = [getFakeGameMap()];
            const filters: GameMapFilters = { mapSize: MapSize.SIZE_10X10 };
            mockLean.mockResolvedValue(mockMaps);

            const result = await service.getGameMapsByFilter(filters);

            expect(mockGameMapModel.find).toHaveBeenCalledWith({ mapSize: MapSize.SIZE_10X10 });
            expect(plainToInstance).toHaveBeenCalledWith(GameMapInfoDto, mockMaps, { excludeExtraneousValues: true });
            expect(result).toHaveLength(1);
        });

        it('should return filtered game maps by gameType', async () => {
            const mockMaps = [getFakeGameMap()];
            const filters: GameMapFilters = { gameType: GameType.CLASSIC };
            mockLean.mockResolvedValue(mockMaps);

            const result = await service.getGameMapsByFilter(filters);

            expect(mockGameMapModel.find).toHaveBeenCalledWith({ gameType: GameType.CLASSIC });
            expect(plainToInstance).toHaveBeenCalledWith(GameMapInfoDto, mockMaps, { excludeExtraneousValues: true });
            expect(result).toHaveLength(1);
        });

        it('should return filtered game maps by isVisible', async () => {
            const mockMaps = [getFakeGameMap()];
            const filters: GameMapFilters = { isVisible: true };
            mockLean.mockResolvedValue(mockMaps);

            const result = await service.getGameMapsByFilter(filters);

            expect(mockGameMapModel.find).toHaveBeenCalledWith({ isVisible: true });
            expect(plainToInstance).toHaveBeenCalledWith(GameMapInfoDto, mockMaps, { excludeExtraneousValues: true });
            expect(result).toHaveLength(1);
        });

        it('should combine multiple filters', async () => {
            const mockMaps = [getFakeGameMap()];
            const filters: GameMapFilters = {
                mapSize: MapSize.SIZE_10X10,
                gameType: GameType.CLASSIC,
                isVisible: true,
            };
            mockLean.mockResolvedValue(mockMaps);

            const result = await service.getGameMapsByFilter(filters);

            expect(mockGameMapModel.find).toHaveBeenCalledWith({
                mapSize: MapSize.SIZE_10X10,
                gameType: GameType.CLASSIC,
                isVisible: true,
            });
            expect(plainToInstance).toHaveBeenCalledWith(GameMapInfoDto, mockMaps, { excludeExtraneousValues: true });
            expect(result).toHaveLength(1);
        });

        it('should return all maps when no filters provided', async () => {
            const mockMaps = [getFakeGameMap(), getFakeGameMap()];
            const filters: GameMapFilters = {};
            mockLean.mockResolvedValue(mockMaps);

            const result = await service.getGameMapsByFilter(filters);

            expect(mockGameMapModel.find).toHaveBeenCalledWith({});
            expect(plainToInstance).toHaveBeenCalledWith(GameMapInfoDto, mockMaps, { excludeExtraneousValues: true });
            expect(result).toHaveLength(2);
        });

        it('should reject when database query fails', async () => {
            const filters: GameMapFilters = {};
            mockLean.mockRejectedValue(new Error('DB Error'));

            await expect(service.getGameMapsByFilter(filters)).rejects.toContain('Failed to get game maps by filter');
        });
    });
});
