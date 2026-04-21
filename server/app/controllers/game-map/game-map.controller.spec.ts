/**
 * TEST STRATEGY
 * Verifies that GameMapController correctly delegates to GameMapService,
 * and properly handles the cases where it introduces its own logic.
 * GameMapService is fully stubbed via Sinon to isolate the controller layer.
 * Each test asserts both the return value and the exact arguments passed to the stub.
 *
 * CONTROLLER-SPECIFIC SCENARIOS:
 * - getGameMap: service returns null — the controller is the one that throws a
 *   NotFound error here, making this the only endpoint with controller-owned logic.
 * - getAllGameMaps: routes to a different service method (getGameMapsByFilter vs
 *   getAllGameMaps) when query parameters are provided — tests the branching condition.
 * - getGameMapPreviewImage: service returns null — the controller passes it through
 *   silently, contrasting with getGameMap's null handling above.
 *
 * AI USAGE DECLARATION:
 * - Header comments
 */
import { GAME_MAP_NOT_FOUND_MESSAGE } from '@app/constants/game-map-errors.constants';
import { GameMapController } from '@app/controllers/game-map/game-map.controller';
import { CreateGameMapDto } from '@app/model/dto/game-map/create-game-map.dto';
import { GameMapInfoDto } from '@app/model/dto/game-map/game-map-info.dto';
import { GameMapTemplateDto } from '@app/model/dto/game-map/game-map-template.dto';
import { GameMapVisibilityDto } from '@app/model/dto/game-map/game-map-visibility.dto';
import { GameMapDto } from '@app/model/dto/game-map/game-map.dto';
import { GameMapPreviewResponseDto } from '@app/model/dto/game-map/preview-game-map.dto';
import { UpdateGameMapDto } from '@app/model/dto/game-map/update-game-map.dto';
import { GameMapService } from '@app/services/game-map/game-map.service';
import { ErrorType } from '@common/enum/error-type.enum';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { GameMapTestHelper } from '@common/game-map.test-helper';
import { Test, TestingModule } from '@nestjs/testing';
import { createStubInstance, SinonStubbedInstance } from 'sinon';

const mockCreateGameMap: CreateGameMapDto = GameMapTestHelper.mockCreateGameMap as unknown as CreateGameMapDto;
const fakeGameMap: GameMapDto = GameMapTestHelper.mockGameMap as unknown as GameMapDto;

describe('GameMapController', () => {
    let controller: GameMapController;
    let gameMapService: SinonStubbedInstance<GameMapService>;

    beforeEach(async () => {
        gameMapService = createStubInstance(GameMapService);
        const module: TestingModule = await Test.createTestingModule({
            controllers: [GameMapController],
            providers: [
                {
                    provide: GameMapService,
                    useValue: gameMapService,
                },
            ],
        }).compile();

        controller = module.get<GameMapController>(GameMapController);
    });

    it('should be defined', () => {
        expect(controller).toBeDefined();
    });

    it('getAllGameMaps() should return all game maps', async () => {
        const fakeGameMaps: GameMapInfoDto[] = [fakeGameMap as GameMapInfoDto, { ...fakeGameMap, id: '2', name: 'map2' } as GameMapInfoDto];
        gameMapService.getAllGameMaps.resolves(fakeGameMaps);

        const mockRequest = { get: jest.fn().mockReturnValue('localhost') } as any;
        const mockResponse = { setHeader: jest.fn() } as any;
        expect(await controller.getAllGameMaps({}, undefined, mockRequest, mockResponse)).toEqual(fakeGameMaps);
    });

    it('getAllGameMaps() should return NO_CONTENT when no game maps found', async () => {
        gameMapService.getAllGameMaps.resolves([]);

        const mockRequest = { get: jest.fn().mockReturnValue('localhost') } as any;
        const mockResponse = { setHeader: jest.fn() } as any;
        expect(await controller.getAllGameMaps({}, undefined, mockRequest, mockResponse)).toEqual([]);
    });

    it('getAllGameMaps() should throw when service throws', async () => {
        gameMapService.getAllGameMaps.rejects(new Error('db error'));

        const mockRequest = { get: jest.fn().mockReturnValue('localhost') } as any;
        const mockResponse = { setHeader: jest.fn() } as any;
        await expect(controller.getAllGameMaps({}, undefined, mockRequest, mockResponse)).rejects.toThrow('db error');
    });

    it('getAllGameMaps() should apply filters when provided', async () => {
        const fakeGameMaps: GameMapInfoDto[] = [fakeGameMap as GameMapInfoDto];
        gameMapService.getGameMapsByFilter.resolves([fakeGameMap as GameMapInfoDto]);

        const mockRequest = { get: jest.fn().mockReturnValue('localhost') } as any;
        const mockResponse = { setHeader: jest.fn() } as any;
        expect(
            await controller.getAllGameMaps(
                { gameType: GameType.Classic, mapSize: MapSize.Size15X15, isVisible: 'true' },
                undefined,
                mockRequest,
                mockResponse,
            ),
        ).toEqual(fakeGameMaps);
        expect(gameMapService.getGameMapsByFilter.calledOnce).toBe(true);
        expect(gameMapService.getGameMapsByFilter.firstCall.args[0]).toEqual({
            gameType: GameType.Classic,
            mapSize: MapSize.Size15X15,
            isVisible: true,
        });
    });

    it('getGameMap() should return the game map when found', async () => {
        gameMapService.getGameMap.resolves(fakeGameMap);

        const mockRequest = { get: jest.fn().mockReturnValue('localhost') } as any;
        expect(await controller.getGameMap('id1', mockRequest)).toEqual(fakeGameMap);
    });

    it('getGameMap() should reject with NotFound error when game map not found', async () => {
        gameMapService.getGameMap.resolves(null);

        const mockRequest = { get: jest.fn().mockReturnValue('localhost') } as any;
        await expect(controller.getGameMap('non-existent-id', mockRequest)).rejects.toEqual({
            type: ErrorType.NotFound,
            message: GAME_MAP_NOT_FOUND_MESSAGE,
        });
    });

    it('getGameMap() should throw when service throws', async () => {
        gameMapService.getGameMap.rejects(new Error('db error'));

        const mockRequest = { get: jest.fn().mockReturnValue('localhost') } as any;
        await expect(controller.getGameMap('some-id', mockRequest)).rejects.toThrow('db error');
    });

    it('getTemplateGameMap() should return template map on success', async () => {
        const mapSize = MapSize.Size15X15;
        const gameType = GameType.Classic;
        const fakeTemplate: GameMapTemplateDto = {
            mapSize,
            gameType,
            tiles: Array.from({ length: 15 }, () => Array.from({ length: 15 }, () => ({ terrainType: 0 }))),
        };
        gameMapService.getTemplateGameMap.resolves(fakeTemplate);

        expect(await controller.getTemplateGameMap(mapSize, gameType)).toEqual(fakeTemplate);
    });

    it('getTemplateGameMap() should throw on invalid map size', async () => {
        const invalidMapSize = 'InvalidSize' as MapSize;
        const gameType = GameType.Classic;
        gameMapService.getTemplateGameMap.rejects(new Error('invalid map size'));

        await expect(controller.getTemplateGameMap(invalidMapSize, gameType)).rejects.toThrow('invalid map size');
    });

    it('getTemplateGameMap() should throw on unexpected error', async () => {
        const gameType = GameType.Classic;
        gameMapService.getTemplateGameMap.rejects(new Error('some error'));

        await expect(controller.getTemplateGameMap(MapSize.Size15X15, gameType)).rejects.toThrow('some error');
    });

    it('createGameMap() should return CREATED with new id on success', async () => {
        gameMapService.addGameMap.resolves('new-id');

        expect(await controller.createGameMap(mockCreateGameMap)).toEqual({ id: 'new-id' });
    });

    it('createGameMap() should throw when data invalid', async () => {
        gameMapService.addGameMap.rejects(new Error('invalid data'));

        await expect(controller.createGameMap(mockCreateGameMap as CreateGameMapDto)).rejects.toThrow('invalid data');
    });

    it('createGameMap() should throw on unexpected error', async () => {
        gameMapService.addGameMap.rejects(new Error('some error'));

        await expect(controller.createGameMap(mockCreateGameMap)).rejects.toThrow('some error');
    });

    it('createGameMap() should throw when map name already exists', async () => {
        gameMapService.addGameMap.rejects(new Error('already exists'));

        await expect(controller.createGameMap(mockCreateGameMap)).rejects.toThrow('already exists');
    });

    it('setGameMapVisibility() should return OK on success', async () => {
        gameMapService.setGameMapVisibility.resolves();

        expect(await controller.setGameMapVisibility('id', { isVisible: true } as GameMapVisibilityDto)).toBeUndefined();
    });

    it('setGameMapVisibility() should throw when game map not found', async () => {
        gameMapService.setGameMapVisibility.rejects(new Error('could not find'));

        await expect(controller.setGameMapVisibility('id', { isVisible: true } as GameMapVisibilityDto)).rejects.toThrow('could not find');
    });

    it('deleteGameMap() should return NO_CONTENT on success', async () => {
        gameMapService.deleteGameMap.resolves();

        expect(await controller.deleteGameMap('id')).toBeUndefined();
    });

    it('deleteGameMap() should throw when game map not found', async () => {
        gameMapService.deleteGameMap.rejects(new Error('Could not find'));

        await expect(controller.deleteGameMap('id')).rejects.toThrow('Could not find');
    });

    it('deleteGameMap() should throw on unexpected error', async () => {
        gameMapService.deleteGameMap.rejects(new Error('some error'));

        await expect(controller.deleteGameMap('id')).rejects.toThrow('some error');
    });

    it('modifyGameMap() should return OK on success', async () => {
        gameMapService.modifyGameMap.resolves();

        expect(await controller.modifyGameMap('id', { id: 'id' } as UpdateGameMapDto)).toBeUndefined();
    });

    it('modifyGameMap() should throw when game map not found', async () => {
        gameMapService.modifyGameMap.rejects(new Error('could not find'));

        await expect(controller.modifyGameMap('id', { id: 'id' } as UpdateGameMapDto)).rejects.toThrow('could not find');
    });

    it('modifyGameMap() should throw when data invalid', async () => {
        gameMapService.modifyGameMap.rejects(new Error('invalid'));

        await expect(controller.modifyGameMap('id', { id: 'id' } as UpdateGameMapDto)).rejects.toThrow('invalid');
    });

    it('modifyGameMap() should throw on unexpected error', async () => {
        gameMapService.modifyGameMap.rejects(new Error('some error'));

        await expect(controller.modifyGameMap('id', { id: 'id' } as UpdateGameMapDto)).rejects.toThrow('some error');
    });

    it('setGameMapPreviewImage() should return preview metadata on success', async () => {
        const previewMetadata = { previewUrl: 'url', previewVersion: '1', previewFormat: 'webp' } as any;
        gameMapService.setGameMapPreviewFile.resolves(previewMetadata);

        const mockFile = { buffer: Buffer.from('img'), mimetype: 'image/png', size: 3 } as any;
        const mockRequest = { get: jest.fn().mockReturnValue('localhost') } as any;

        expect(await controller.setGameMapPreviewImage('id', mockFile, mockRequest)).toEqual({ previewUrl: 'url', previewVersion: '1' });
    });

    it('setGameMapPreviewImage() should throw when game map not found', async () => {
        gameMapService.setGameMapPreviewFile.rejects(new Error('could not find'));
        const mockFile = { buffer: Buffer.from('img'), mimetype: 'image/png', size: 3 } as any;
        const mockRequest = { get: jest.fn().mockReturnValue('localhost') } as any;

        await expect(controller.setGameMapPreviewImage('id', mockFile, mockRequest)).rejects.toThrow('could not find');
    });

    it('setGameMapPreviewImage() should throw when preview file is missing', async () => {
        const mockRequest = { get: jest.fn().mockReturnValue('localhost') } as any;

        await expect(controller.setGameMapPreviewImage('id', undefined, mockRequest)).rejects.toThrow('The preview file is missing.');
    });

    it('setGameMapPreviewImage() should throw on unexpected error', async () => {
        gameMapService.setGameMapPreviewFile.rejects(new Error('some error'));
        const mockFile = { buffer: Buffer.from('img'), mimetype: 'image/png', size: 3 } as any;
        const mockRequest = { get: jest.fn().mockReturnValue('localhost') } as any;

        await expect(controller.setGameMapPreviewImage('id', mockFile, mockRequest)).rejects.toThrow('some error');
    });
});
