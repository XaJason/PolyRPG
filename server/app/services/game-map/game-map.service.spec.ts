/**
 * AI-generated: Test strategy comments generated with AI assistance, reviewed and validated.
 *
 * TEST STRATEGY
 * Validation category: Server service logic + Database communication
 *
 * Edge cases tested:
 * - Invalid MongoDB ID: Tested because malformed IDs cause Mongoose errors
 * - Non-existent game (404 error): Tested because a game can be deleted between requests
 * - Duplicate name (409 Conflict error): Tested because names must be unique
 * - Image too large (MAX_PREVIEW_IMAGE_SIZE_BYTES): Tested to validate size limit
 * - Description too long (MAX_GAME_MAP_DESCRIPTION_LENGTH): Tested to validate character limits
 * - Name too long (NAME_MAX_LENGTH): Tested to validate name field limit
 * - Database errors: Tested to ensure DB errors are handled properly
 * - List order preserved after modification: Tested because updateOne should not change position
 *
 * Enrique Approved, since we test the service in depth
 * (Enrique conversation with Nils on 2026-02-08)
 */

/* eslint-disable max-lines -- The game map service has a lot of tests to do */
import { GameMapService } from '@app/services/game-map/game-map.service';
import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';

import { ErrorSchema } from '@app/common/interfaces/error.interface';
import { BAD_MAP_ID_FORMAT_MESSAGE, DUPLICATE_GAME_MAP_NAME_MESSAGE, GAME_MAP_NOT_FOUND_MESSAGE } from '@app/constants/game-map-errors.constants';
import { GameMap } from '@app/game-map/game-map.schema';
import { CreateGameMapDto } from '@app/model/dto/game-map/create-game-map.dto';
import { GameMapInfoDto } from '@app/model/dto/game-map/game-map-info.dto';
import { GameMapDto } from '@app/model/dto/game-map/game-map.dto';
import { GameMapPreviewResponseDto } from '@app/model/dto/game-map/preview-game-map.dto';
import { UpdateGameMapDto } from '@app/model/dto/game-map/update-game-map.dto';
import { GameMapValidationService } from '@app/services/game-map/validation/game-map-validation.service';
import { getInvalidMapSizeMessage } from '@app/utils/game-map/game-map-errors.utils';
import {
    DEFAULT_TILE_TYPE,
    MAP_SIZES_INFOS,
    MAX_GAME_MAP_DESCRIPTION_LENGTH,
    MAX_GAME_MAP_NAME_LENGTH,
    MAX_PREVIEW_IMAGE_SIZE_BYTES,
} from '@common/common.constants';
import { ErrorType } from '@common/enum/error-type.enum';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { GameMapTestHelper } from '@common/game-map.test-helper';
import { GameMapFilters } from '@common/interface/game-map.interface';

import * as classTransformer from 'class-transformer';
import * as classValidator from 'class-validator';
import mongoose from 'mongoose';

const getString = (length: number): string => 'x'.repeat(length);
const getRandomId = (): string => new mongoose.Types.ObjectId().toString();
const getBase64String = (length: number): string => Buffer.from(getString(length)).toString('base64');

const MOCK_CREATE_GAME_MAP_DTO = GameMapTestHelper.mockCreateGameMap as unknown as CreateGameMapDto;
const VALID_BASE64_IMAGE = 'data:image/png;base64,' + getBase64String(MAX_PREVIEW_IMAGE_SIZE_BYTES / 2);
const INVALID_BASE64_IMAGE = 'data:image/png;base64,' + getBase64String(MAX_PREVIEW_IMAGE_SIZE_BYTES + 1);
const DB_ERROR = new Error('DB Error');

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
            const mockMaps = [GameMapTestHelper.mockGameMap, GameMapTestHelper.mockGameMap];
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
            mockLean.mockRejectedValue(DB_ERROR);

            await expect(service.getAllGameMaps()).rejects.toContain('Échec de la récupération des cartes de jeu.');
        });
    });

    describe('getGameMap', () => {
        it('should reject with Validation error for invalid MongoDB ID', async () => {
            await expect(service.getGameMap('invalid-id')).rejects.toEqual({
                type: ErrorType.Validation,
                message: BAD_MAP_ID_FORMAT_MESSAGE,
            } as ErrorSchema);
        });

        it('should return game map for valid ID', async () => {
            const validId = getRandomId();
            mockLean.mockResolvedValue(GameMapTestHelper.mockGameMap);

            const result = await service.getGameMap(validId);

            expect(mockGameMapModel.findOne).toHaveBeenCalledWith({ _id: validId });
            expect(plainToInstance).toHaveBeenCalledWith(GameMapDto, GameMapTestHelper.mockGameMap, { excludeExtraneousValues: true });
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
            mockLean.mockRejectedValue(DB_ERROR);

            await expect(service.getGameMap(validId)).rejects.toContain('Échec de la récupération de la carte de jeu.');
        });
    });

    describe('getGameMapByName', () => {
        it('should return game map when found by name', async () => {
            mockLean.mockResolvedValue(GameMapTestHelper.mockGameMap);

            const result = await service.getGameMapByName(GameMapTestHelper.mockGameMap.name);

            expect(mockGameMapModel.findOne).toHaveBeenCalledWith({
                name: { $regex: `^${GameMapTestHelper.mockGameMap.name}$`, $options: 'i' },
            });
            expect(plainToInstance).toHaveBeenCalledWith(GameMapDto, GameMapTestHelper.mockGameMap, { excludeExtraneousValues: true });
            expect(result).toBeDefined();
        });

        it('should return null when game map is not found', async () => {
            mockLean.mockResolvedValue(null);

            const result = await service.getGameMapByName('non-existent');

            expect(result).toBeNull();
        });

        it('should reject when database query fails', async () => {
            mockLean.mockRejectedValue(DB_ERROR);

            await expect(service.getGameMapByName('test')).rejects.toContain('Échec de la récupération de la carte de jeu par nom.');
        });
    });

    describe('getTemplateGameMap', () => {
        // AI Usage Declaration (used to generate all combinations of map sizes and game types)
        it.each(Object.values(MapSize).flatMap((mapSize) => Object.values(GameType).map((gameType) => [mapSize, gameType] as const)))(
            'should return a template for %s map size and %s game type',
            async (mapSize: MapSize, gameType: GameType) => {
                const result = await service.getTemplateGameMap(mapSize, gameType);

                expect(result.mapSize).toBe(mapSize);
                expect(result.gameType).toBe(gameType);
                expect(result.tiles).toHaveLength(MAP_SIZES_INFOS[mapSize].size);
                expect(result.tiles[0]).toHaveLength(MAP_SIZES_INFOS[mapSize].size);
                expect(result.tiles.every((row) => row.every((tile) => tile.terrainType === DEFAULT_TILE_TYPE))).toBe(true);
            },
        );

        it('should reject with Validation error for invalid map size', async () => {
            const invalidSize = 'INVALID_SIZE' as MapSize;

            await expect(service.getTemplateGameMap(invalidSize, GameType.Classic)).rejects.toEqual({
                type: ErrorType.Validation,
                message: getInvalidMapSizeMessage(invalidSize),
            } as ErrorSchema);
        });
    });

    describe('addGameMap', () => {
        const createdId = getRandomId();

        it('should create and return ID when game map is valid', async () => {
            mockValidationService.validateGameMap.mockReturnValue(null);
            mockLean.mockResolvedValue(null); // No existing map with same name
            mockGameMapModel.create.mockResolvedValue({ _id: createdId });

            const result = await service.addGameMap(MOCK_CREATE_GAME_MAP_DTO);

            expect(mockGameMapModel.create).toHaveBeenCalledWith(expect.objectContaining(MOCK_CREATE_GAME_MAP_DTO));
            expect(result).toBe(createdId);
        });

        it('should validate dto from provided gameMapDto before creation', async () => {
            mockValidationService.validateGameMap.mockReturnValue(null);
            mockLean.mockResolvedValue(null); // No existing map with same name
            mockGameMapModel.create.mockResolvedValue({ _id: getRandomId() });

            await service.addGameMap(MOCK_CREATE_GAME_MAP_DTO);

            expect(plainToInstance).toHaveBeenCalledWith(CreateGameMapDto, MOCK_CREATE_GAME_MAP_DTO, { excludeExtraneousValues: true });
            expect(validate).toHaveBeenCalled();
        });

        it('should trim name and description before validation and creation', async () => {
            const createDto = {
                ...MOCK_CREATE_GAME_MAP_DTO,
                name: ' ' + MOCK_CREATE_GAME_MAP_DTO.name + ' ',
                description: ' ' + MOCK_CREATE_GAME_MAP_DTO.description + ' ',
            };
            mockValidationService.validateGameMap.mockReturnValue(null);
            mockLean.mockResolvedValue(null); // No existing map with same name
            mockGameMapModel.create.mockResolvedValue({ _id: createdId });

            await service.addGameMap(createDto);

            expect(mockGameMapModel.create).toHaveBeenCalledWith(expect.objectContaining(MOCK_CREATE_GAME_MAP_DTO));
        });

        it('should set by default the created game map as not visible', async () => {
            mockValidationService.validateGameMap.mockReturnValue(null);
            mockLean.mockResolvedValue(null); // No existing map with same name
            mockGameMapModel.create.mockResolvedValue({ _id: createdId });

            await service.addGameMap(MOCK_CREATE_GAME_MAP_DTO);

            expect(mockGameMapModel.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    ...MOCK_CREATE_GAME_MAP_DTO,
                    isVisible: false,
                }),
            );
        });

        it('should set by default the lastModified field to current date', async () => {
            const fakeDate = new Date();

            mockValidationService.validateGameMap.mockReturnValue(null);
            mockLean.mockResolvedValue(null); // No existing map with same name
            mockGameMapModel.create.mockResolvedValue({ _id: createdId });

            jest.useFakeTimers().setSystemTime(fakeDate);

            await service.addGameMap(MOCK_CREATE_GAME_MAP_DTO);

            expect(mockGameMapModel.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    ...MOCK_CREATE_GAME_MAP_DTO,
                    lastModified: fakeDate,
                }),
            );

            jest.useRealTimers();
        });

        it.each([
            { existingName: GameMapTestHelper.mockGameMap.name, newName: GameMapTestHelper.mockGameMap.name, case: 'same name' },
            {
                existingName: GameMapTestHelper.mockGameMap.name.toUpperCase(),
                newName: GameMapTestHelper.mockGameMap.name.toLowerCase(),
                case: 'case-insensitive duplicate name',
            },
            {
                existingName: GameMapTestHelper.mockGameMap.name + ' ',
                newName: GameMapTestHelper.mockGameMap.name,
                case: 'duplicate name with trailing space',
            },
        ])('should reject with Conflict when $case', async ({ existingName, newName }) => {
            const existingMap = { ...GameMapTestHelper.mockGameMap, name: existingName };
            const newMap = { ...MOCK_CREATE_GAME_MAP_DTO, name: newName };

            mockValidationService.validateGameMap.mockReturnValue(null);
            mockLean.mockResolvedValue(existingMap);

            await expect(service.addGameMap(newMap)).rejects.toEqual({
                type: ErrorType.Conflict,
                message: DUPLICATE_GAME_MAP_NAME_MESSAGE,
            } as ErrorSchema);

            expect(mockGameMapModel.create).not.toHaveBeenCalled();
        });

        it('should reject with validation errors from validation service', async () => {
            const validationError: ErrorSchema = {
                type: ErrorType.Validation,
                messages: ['Validation failed'],
            };

            mockValidationService.validateGameMap.mockReturnValue(validationError);

            await expect(service.addGameMap(MOCK_CREATE_GAME_MAP_DTO)).rejects.toEqual(validationError);

            expect(mockGameMapModel.create).not.toHaveBeenCalled();
        });

        it('should reject with DTO validation errors for invalid DTO', async () => {
            await expect(service.addGameMap(GameMapTestHelper.mockEmptyGameMap as CreateGameMapDto)).rejects.toMatchObject({
                type: ErrorType.Validation,
            });

            expect(mockGameMapModel.create).not.toHaveBeenCalled();
        });

        it('should reject when database create fails', async () => {
            mockValidationService.validateGameMap.mockReturnValue(null);
            mockLean.mockResolvedValue(null);
            mockGameMapModel.create.mockRejectedValue(DB_ERROR);

            await expect(service.addGameMap(MOCK_CREATE_GAME_MAP_DTO)).rejects.toContain("Échec de l'insertion de la carte de jeu.");
        });

        it('should reject when name is too long', async () => {
            const createDto = { ...MOCK_CREATE_GAME_MAP_DTO, name: getString(MAX_GAME_MAP_NAME_LENGTH + 1) };

            await expect(service.addGameMap(createDto)).rejects.toMatchObject({
                type: ErrorType.Validation,
            });

            expect(mockGameMapModel.create).not.toHaveBeenCalled();
        });

        it('should reject when description is too long', async () => {
            const createDto = { ...MOCK_CREATE_GAME_MAP_DTO, description: getString(MAX_GAME_MAP_DESCRIPTION_LENGTH + 1) };

            await expect(service.addGameMap(createDto)).rejects.toMatchObject({
                type: ErrorType.Validation,
            });

            expect(mockGameMapModel.create).not.toHaveBeenCalled();
        });
    });

    describe('deleteGameMap', () => {
        const validId = getRandomId();
        it('should delete game map successfully', async () => {
            mockGameMapModel.deleteOne.mockResolvedValue({ deletedCount: 1 });

            await expect(service.deleteGameMap(validId)).resolves.not.toThrow();
            expect(mockGameMapModel.deleteOne).toHaveBeenCalledWith({ _id: validId });
        });

        it('should reject with Validation error for invalid MongoDB ID', async () => {
            await expect(service.deleteGameMap('invalid-id')).rejects.toEqual({
                type: ErrorType.Validation,
                message: BAD_MAP_ID_FORMAT_MESSAGE,
            } as ErrorSchema);

            expect(mockGameMapModel.deleteOne).not.toHaveBeenCalled();
        });

        it('should reject with NotFound when map does not exist', async () => {
            mockGameMapModel.deleteOne.mockResolvedValue({ deletedCount: 0 });

            await expect(service.deleteGameMap(validId)).rejects.toEqual({
                type: ErrorType.NotFound,
                message: GAME_MAP_NOT_FOUND_MESSAGE,
            } as ErrorSchema);

            expect(mockGameMapModel.deleteOne).toHaveBeenCalledWith({ _id: validId });
        });

        it('should reject when database delete fails', async () => {
            mockGameMapModel.deleteOne.mockRejectedValue(DB_ERROR);

            await expect(service.deleteGameMap(validId)).rejects.toContain('Échec de la suppression de la carte de jeu.');
        });
    });

    describe('setGameMapVisibility', () => {
        const validId = getRandomId();
        it.each([true, false])('should update visibility successfully', async (isVisible) => {
            mockGameMapModel.updateOne.mockResolvedValue({ matchedCount: 1 });

            await expect(service.setGameMapVisibility(validId, isVisible)).resolves.not.toThrow();
            expect(mockGameMapModel.updateOne).toHaveBeenCalledWith({ _id: validId }, { isVisible });
        });

        it('should reject with Validation error for invalid MongoDB ID', async () => {
            await expect(service.setGameMapVisibility('invalid-id', true)).rejects.toEqual({
                type: ErrorType.Validation,
                message: BAD_MAP_ID_FORMAT_MESSAGE,
            } as ErrorSchema);

            expect(mockGameMapModel.updateOne).not.toHaveBeenCalled();
        });

        it('should reject with NotFound when map does not exist', async () => {
            mockGameMapModel.updateOne.mockResolvedValue({ matchedCount: 0 });

            await expect(service.setGameMapVisibility(validId, true)).rejects.toEqual({
                type: ErrorType.NotFound,
                message: GAME_MAP_NOT_FOUND_MESSAGE,
            } as ErrorSchema);

            expect(mockGameMapModel.updateOne).toHaveBeenCalledWith({ _id: validId }, { isVisible: true });
        });

        it('should reject when database update fails', async () => {
            mockGameMapModel.updateOne.mockRejectedValue(DB_ERROR);

            await expect(service.setGameMapVisibility(validId, true)).rejects.toContain(
                'Échec de la modification de la visibilité de la carte de jeu.',
            );
        });
    });

    describe('modifyGameMap', () => {
        let updateDto: UpdateGameMapDto;

        beforeEach(() => {
            updateDto = {
                id: GameMapTestHelper.mockGameMap.id,
                name: 'Updated Name',
                description: 'Updated Description',
            };
        });

        it('should update game map successfully', async () => {
            mockLean.mockResolvedValue(GameMapTestHelper.mockGameMap);
            mockValidationService.validateGameMap.mockReturnValue(null);
            mockGameMapModel.updateOne.mockResolvedValue({ matchedCount: 1 });

            await expect(service.modifyGameMap(updateDto)).resolves.not.toThrow();
            expect(mockGameMapModel.updateOne).toHaveBeenCalledWith({ _id: GameMapTestHelper.mockGameMap.id }, expect.objectContaining(updateDto));
        });

        it('should reject if dto validation fails', async () => {
            updateDto.name = '';
            await expect(service.modifyGameMap(updateDto)).rejects.toMatchObject({
                type: ErrorType.Validation,
            });

            expect(plainToInstance).toHaveBeenCalledWith(UpdateGameMapDto, updateDto, { excludeExtraneousValues: true });
            expect(validate).toHaveBeenCalled();
            expect(mockValidationService.validateGameMap).not.toHaveBeenCalled();
            expect(mockGameMapModel.updateOne).not.toHaveBeenCalled();
        });

        it('should reject if game map does not exist', async () => {
            mockLean.mockResolvedValue(null);

            await expect(service.modifyGameMap(updateDto)).rejects.toEqual({
                type: ErrorType.NotFound,
                message: GAME_MAP_NOT_FOUND_MESSAGE,
            } as ErrorSchema);
            expect(mockGameMapModel.updateOne).not.toHaveBeenCalled();
        });

        it('should reject if game map validation fails', async () => {
            const validationError: ErrorSchema = {
                type: ErrorType.Validation,
                messages: ['Validation failed'],
            };

            mockLean.mockResolvedValue(GameMapTestHelper.mockGameMap);
            mockValidationService.validateGameMap.mockReturnValue(validationError);

            await expect(service.modifyGameMap(updateDto)).rejects.toEqual(validationError);
            expect(mockValidationService.validateGameMap).toHaveBeenCalled();
            expect(mockGameMapModel.updateOne).not.toHaveBeenCalled();
        });

        it('should trim name and description before modifying', async () => {
            updateDto.name = ' ' + GameMapTestHelper.mockGameMap.name + ' ';
            updateDto.description = ' ' + GameMapTestHelper.mockGameMap.description + ' ';

            mockLean.mockResolvedValue(GameMapTestHelper.mockGameMap);
            mockValidationService.validateGameMap.mockReturnValue(null);
            mockGameMapModel.updateOne.mockResolvedValue({ matchedCount: 1 });

            await service.modifyGameMap(updateDto);

            expect(mockGameMapModel.updateOne).toHaveBeenCalledWith(
                { _id: GameMapTestHelper.mockGameMap.id },
                expect.objectContaining({
                    name: GameMapTestHelper.mockGameMap.name,
                    description: GameMapTestHelper.mockGameMap.description,
                }),
            );
        });

        it.each([
            { existingName: GameMapTestHelper.mockGameMap.name, newName: GameMapTestHelper.mockGameMap.name, case: 'same name' },
            {
                existingName: GameMapTestHelper.mockGameMap.name.toUpperCase(),
                newName: GameMapTestHelper.mockGameMap.name.toLowerCase(),
                case: 'case-insensitive duplicate name',
            },
            {
                existingName: GameMapTestHelper.mockGameMap.name + ' ',
                newName: GameMapTestHelper.mockGameMap.name,
                case: 'duplicate name with trailing space',
            },
        ])('should reject updating with Conflict when $case', async ({ existingName, newName }) => {
            updateDto.name = newName;
            const anotherMap = { ...GameMapTestHelper.mockGameMap, name: existingName, id: getRandomId() };

            mockLean.mockResolvedValueOnce(GameMapTestHelper.mockGameMap); // For existence check
            mockLean.mockResolvedValueOnce(anotherMap); // For duplicate name check
            mockValidationService.validateGameMap.mockReturnValue(null);

            await expect(service.modifyGameMap(updateDto)).rejects.toEqual({
                type: ErrorType.Conflict,
                message: DUPLICATE_GAME_MAP_NAME_MESSAGE,
            } as ErrorSchema);
            expect(mockGameMapModel.findOne).toHaveBeenNthCalledWith(2, {
                name: { $regex: `^${updateDto.name}$`, $options: 'i' },
            });
            expect(mockGameMapModel.updateOne).not.toHaveBeenCalled();
        });

        it('should set the modified game map as hidden', async () => {
            const existingMap = { ...GameMapTestHelper.mockGameMap, isVisible: true };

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
            const fakeDate = new Date();

            mockLean.mockResolvedValue(GameMapTestHelper.mockGameMap);
            mockValidationService.validateGameMap.mockReturnValue(null);
            mockGameMapModel.updateOne.mockResolvedValue({ matchedCount: 1 });

            jest.useFakeTimers().setSystemTime(fakeDate);

            await service.modifyGameMap(updateDto);

            expect(mockGameMapModel.updateOne).toHaveBeenCalledWith(
                { _id: updateDto.id },
                expect.objectContaining({
                    lastModified: fakeDate,
                }),
            );

            jest.useRealTimers();
        });

        it('should reject with NotFound when database update affects no documents', async () => {
            mockLean.mockResolvedValue(GameMapTestHelper.mockGameMap);
            mockValidationService.validateGameMap.mockReturnValue(null);
            mockGameMapModel.updateOne.mockResolvedValue({ matchedCount: 0 });

            await expect(service.modifyGameMap(updateDto)).rejects.toEqual({
                type: ErrorType.NotFound,
                message: GAME_MAP_NOT_FOUND_MESSAGE,
            } as ErrorSchema);
            expect(mockGameMapModel.updateOne).toHaveBeenCalledWith({ _id: updateDto.id }, expect.any(Object));
        });

        it('should reject when database update fails', async () => {
            mockLean.mockResolvedValue(GameMapTestHelper.mockGameMap);
            mockValidationService.validateGameMap.mockReturnValue(null);
            mockGameMapModel.updateOne.mockRejectedValue(DB_ERROR);

            await expect(service.modifyGameMap(updateDto)).rejects.toContain('Échec de la modification de la carte de jeu.');
        });

        it('should reject when name is too long', async () => {
            updateDto.name = getString(MAX_GAME_MAP_NAME_LENGTH + 1);

            await expect(service.modifyGameMap(updateDto)).rejects.toMatchObject({
                type: ErrorType.Validation,
            });

            expect(mockGameMapModel.updateOne).not.toHaveBeenCalled();
        });

        it('should reject when description is too long', async () => {
            updateDto.description = getString(MAX_GAME_MAP_DESCRIPTION_LENGTH + 1);

            await expect(service.modifyGameMap(updateDto)).rejects.toMatchObject({
                type: ErrorType.Validation,
            });

            expect(mockGameMapModel.updateOne).not.toHaveBeenCalled();
        });
    });

    describe('setGameMapPreviewImage', () => {
        let previewDto: GameMapPreviewResponseDto;
        beforeEach(() => {
            previewDto = {
                id: GameMapTestHelper.mockGameMap.id,
                previewImage: VALID_BASE64_IMAGE,
            };
        });

        it('should set preview image successfully', async () => {
            mockGameMapModel.updateOne.mockResolvedValue({ matchedCount: 1 });

            await expect(service.setGameMapPreviewImage(previewDto)).resolves.not.toThrow();
            expect(mockGameMapModel.updateOne).toHaveBeenCalledWith({ _id: previewDto.id }, { previewImage: previewDto.previewImage });
        });

        it('should reject with NotFound when map does not exist', async () => {
            mockGameMapModel.updateOne.mockResolvedValue({ matchedCount: 0 });

            await expect(service.setGameMapPreviewImage(previewDto)).rejects.toEqual({
                type: ErrorType.NotFound,
                message: GAME_MAP_NOT_FOUND_MESSAGE,
            } as ErrorSchema);
            expect(mockGameMapModel.updateOne).toHaveBeenCalledWith({ _id: previewDto.id }, { previewImage: previewDto.previewImage });
        });

        it('should reject with validation errors for invalid DTO', async () => {
            const invalidDto = { ...previewDto, id: 'invalid-id' };

            await expect(service.setGameMapPreviewImage(invalidDto)).rejects.toMatchObject({
                type: ErrorType.Validation,
            });
            expect(plainToInstance).toHaveBeenCalledWith(GameMapPreviewResponseDto, invalidDto, { excludeExtraneousValues: true });
            expect(validate).toHaveBeenCalled();
            expect(mockGameMapModel.updateOne).not.toHaveBeenCalled();
        });

        it('should reject if image is too large', async () => {
            previewDto.previewImage = INVALID_BASE64_IMAGE;

            await expect(service.setGameMapPreviewImage(previewDto)).rejects.toMatchObject({
                type: ErrorType.Validation,
            });
            expect(mockGameMapModel.updateOne).not.toHaveBeenCalled();
        });

        it('should reject when database update fails', async () => {
            mockGameMapModel.updateOne.mockRejectedValue(DB_ERROR);

            await expect(service.setGameMapPreviewImage(previewDto)).rejects.toContain("Échec de la définition de l'image de prévisualisation.");
        });
    });

    describe('getGameMapPreviewImage', () => {
        it('should return preview image when found', async () => {
            const mockMap = {
                ...GameMapTestHelper.mockGameMap,
                previewImage: VALID_BASE64_IMAGE,
            };
            mockLean.mockResolvedValue(mockMap);

            const result = await service.getGameMapPreviewImage(mockMap.id);

            expect(mockGameMapModel.findOne).toHaveBeenCalledWith({ _id: mockMap.id });
            expect(plainToInstance).toHaveBeenCalledWith(GameMapPreviewResponseDto, mockMap, { excludeExtraneousValues: true });
            expect(result).toBeDefined();
            expect(result?.previewImage).toBe(mockMap.previewImage);
        });

        it('should reject with Validation error for invalid MongoDB ID', async () => {
            await expect(service.getGameMapPreviewImage('invalid-id')).rejects.toEqual({
                type: ErrorType.Validation,
                message: BAD_MAP_ID_FORMAT_MESSAGE,
            } as ErrorSchema);
            expect(mockGameMapModel.findOne).not.toHaveBeenCalled();
        });

        it('should reject with NotFound when map does not exist', async () => {
            mockLean.mockResolvedValue(null);

            await expect(service.getGameMapPreviewImage(GameMapTestHelper.mockGameMap.id)).rejects.toEqual({
                type: ErrorType.NotFound,
                message: GAME_MAP_NOT_FOUND_MESSAGE,
            } as ErrorSchema);
            expect(mockGameMapModel.findOne).toHaveBeenCalledWith({ _id: GameMapTestHelper.mockGameMap.id });
        });

        it('should return null when map exists but has no preview image', async () => {
            const mockMap = {
                ...GameMapTestHelper.mockGameMap,
                previewImage: null as unknown as string,
            };
            mockLean.mockResolvedValue(mockMap);

            const result = await service.getGameMapPreviewImage(mockMap.id);

            expect(mockGameMapModel.findOne).toHaveBeenCalledWith({ _id: mockMap.id });
            expect(result).toBeNull();
        });

        it('should reject when database query fails', async () => {
            mockLean.mockRejectedValue(DB_ERROR);

            await expect(service.getGameMapPreviewImage(GameMapTestHelper.mockGameMap.id)).rejects.toContain(
                "Échec de la récupération de l'image de prévisualisation.",
            );
        });
    });

    describe('getGameMapsByFilter', () => {
        it.each([
            {
                name: 'mapSize',
                filters: { mapSize: MapSize.Size10X10 },
                expectedFilters: { mapSize: MapSize.Size10X10 },
                expectedLength: 1,
            },
            {
                name: 'gameType',
                filters: { gameType: GameType.Classic },
                expectedFilters: { gameType: GameType.Classic },
                expectedLength: 1,
            },
            {
                name: 'isVisible',
                filters: { isVisible: true },
                expectedFilters: { isVisible: true },
                expectedLength: 1,
            },
            {
                name: 'multiple filters',
                filters: { mapSize: MapSize.Size10X10, gameType: GameType.Classic, isVisible: true },
                expectedFilters: { mapSize: MapSize.Size10X10, gameType: GameType.Classic, isVisible: true },
                expectedLength: 1,
            },
            {
                name: 'no filters',
                filters: {},
                expectedFilters: {},
                expectedLength: 2,
            },
            {
                name: 'bad filter type',
                filters: { randomField: 'randomValue' } as unknown as GameMapFilters,
                expectedFilters: {},
                expectedLength: 2,
            },
        ])('should return filtered game maps by $name', async ({ filters, expectedFilters, expectedLength }) => {
            const mockMaps = Array.from({ length: expectedLength }, () => GameMapTestHelper.mockGameMap);
            mockLean.mockResolvedValue(mockMaps);

            const result = await service.getGameMapsByFilter(filters);

            expect(mockGameMapModel.find).toHaveBeenCalledWith(expectedFilters);
            expect(plainToInstance).toHaveBeenCalledWith(GameMapInfoDto, mockMaps, { excludeExtraneousValues: true });
            expect(result).toHaveLength(expectedLength);
        });

        it('should reject when database query fails', async () => {
            const filters: GameMapFilters = {};
            mockLean.mockRejectedValue(DB_ERROR);

            await expect(service.getGameMapsByFilter(filters)).rejects.toContain('Échec de la récupération des cartes de jeu par filtre.');
        });
    });

    // AI-generated: Tests for list ordering and data persistence
    describe('List Ordering for New Games', () => {
        it('should return games in order with newest last (creation order)', async () => {
            const olderMap = { ...GameMapTestHelper.mockGameMap, id: 'older-id', name: 'Older Map' };
            const newerMap = { ...GameMapTestHelper.mockGameMap, id: 'newer-id', name: 'Newer Map' };
            const mockMaps = [olderMap, newerMap];
            mockLean.mockResolvedValue(mockMaps);

            const result = await service.getAllGameMaps();

            expect(result).toHaveLength(2);
            expect(result[0].name).toBe('Older Map');
            expect(result[1].name).toBe('Newer Map');
        });

        it('should append new game to database without reordering existing games', async () => {
            const createdId = getRandomId();
            mockValidationService.validateGameMap.mockReturnValue(null);
            mockLean.mockResolvedValue(null);
            mockGameMapModel.create.mockResolvedValue({ _id: createdId });

            await service.addGameMap(MOCK_CREATE_GAME_MAP_DTO);

            expect(mockGameMapModel.create).toHaveBeenCalledTimes(1);
        });
    });

    describe('Position Maintenance on Modification', () => {
        it('should not change game position when modifying (uses updateOne, not delete+insert)', async () => {
            const updateDto: UpdateGameMapDto = {
                id: GameMapTestHelper.mockGameMap.id,
                name: 'Modified Name',
                description: 'Modified Description',
            };

            mockLean.mockResolvedValue(GameMapTestHelper.mockGameMap);
            mockValidationService.validateGameMap.mockReturnValue(null);
            mockGameMapModel.updateOne.mockResolvedValue({ matchedCount: 1 });

            await service.modifyGameMap(updateDto);

            expect(mockGameMapModel.updateOne).toHaveBeenCalledWith({ _id: updateDto.id }, expect.any(Object));
            expect(mockGameMapModel.deleteOne).not.toHaveBeenCalled();
            expect(mockGameMapModel.create).not.toHaveBeenCalled();
        });

        it('should verify update operation preserves position (uses updateOne with same ID)', async () => {
            const existingMap = { ...GameMapTestHelper.mockGameMap };

            mockLean.mockResolvedValue(existingMap);
            mockValidationService.validateGameMap.mockReturnValue(null);
            mockGameMapModel.updateOne.mockResolvedValue({ matchedCount: 1 });

            const updateDto: UpdateGameMapDto = {
                id: existingMap.id,
                name: 'Modified Name',
                description: 'Updated Description',
            };

            await service.modifyGameMap(updateDto);

            expect(mockGameMapModel.updateOne).toHaveBeenCalledWith({ _id: existingMap.id }, expect.objectContaining({ name: 'Modified Name' }));
            expect(mockGameMapModel.deleteOne).not.toHaveBeenCalled();
            expect(mockGameMapModel.create).not.toHaveBeenCalled();
        });
    });

    describe('Data Structure Completeness for Persistence', () => {
        it('should persist all required fields for system restart', async () => {
            const createdId = getRandomId();
            mockValidationService.validateGameMap.mockReturnValue(null);
            mockLean.mockResolvedValue(null);
            mockGameMapModel.create.mockResolvedValue({ _id: createdId });

            await service.addGameMap(MOCK_CREATE_GAME_MAP_DTO);

            expect(mockGameMapModel.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    name: expect.any(String),
                    description: expect.any(String),
                    tiles: expect.any(Array),
                    mapSize: expect.any(String),
                    gameType: expect.any(String),
                    isVisible: expect.any(Boolean),
                    lastModified: expect.any(Date),
                }),
            );
        });

        it('should include visibility field (isVisible) in persisted data', async () => {
            const createdId = getRandomId();
            mockValidationService.validateGameMap.mockReturnValue(null);
            mockLean.mockResolvedValue(null);
            mockGameMapModel.create.mockResolvedValue({ _id: createdId });

            await service.addGameMap(MOCK_CREATE_GAME_MAP_DTO);

            expect(mockGameMapModel.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    isVisible: false,
                }),
            );
        });

        it('should include lastModified timestamp for data versioning', async () => {
            const fakeDate = new Date('2026-02-08T12:00:00Z');
            jest.useFakeTimers().setSystemTime(fakeDate);

            const createdId = getRandomId();
            mockValidationService.validateGameMap.mockReturnValue(null);
            mockLean.mockResolvedValue(null);
            mockGameMapModel.create.mockResolvedValue({ _id: createdId });

            await service.addGameMap(MOCK_CREATE_GAME_MAP_DTO);

            expect(mockGameMapModel.create).toHaveBeenCalledWith(
                expect.objectContaining({
                    lastModified: fakeDate,
                }),
            );

            jest.useRealTimers();
        });
    });
});
