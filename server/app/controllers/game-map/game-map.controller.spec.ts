/**
 * TEST STRATEGY
 * Stateless logic verification
 *
 * EDGE CASES:
 * - Handling of all controller methods
 * - Valid and invalid inputs
 * - Service layer exceptions
 */

import { Test, TestingModule } from '@nestjs/testing';
import { GameMapService } from '@app/services/game-map/game-map.service';
import { createStubInstance, SinonStubbedInstance } from 'sinon';
import { GameMapController } from './game-map.controller';
import { UpdateGameMapDto } from '@app/model/dto/game-map/update-game-map.dto';
import { GameMapInfoDto } from '@app/model/dto/game-map/game-map-info.dto';
import { GameMapDto } from '@app/model/dto/game-map/game-map.dto';
import { GameMapPreviewResponseDto } from '@app/model/dto/game-map/preview-game-map.dto';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { CreateGameMapDto } from '@app/model/dto/game-map/create-game-map.dto';
import { GameMapTemplateDto } from '@app/model/dto/game-map/game-map-template.dto';
import { GameMapVisibilityDto } from '@app/model/dto/game-map/game-map-visibility.dto';
import { ErrorType } from '@common/enum/error-type.enum';

describe('GameMapController', () => {
    let controller: GameMapController;
    let gameMapService: SinonStubbedInstance<GameMapService>;

    const mockCreateGameMap: CreateGameMapDto = {
        name: 'Test Map',
        description: 'A map for testing',
        mapSize: MapSize.Size15X15,
        gameType: GameType.Classic,
        tiles: [
            [0, 0],
            [0, 0],
        ],
        startPoints: [{ x: 0, y: 0 }],
    };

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
        const fakeGameMaps: GameMapInfoDto[] = [
            {
                id: '1',
                name: 'map1',
                description: 'desc1',
                mapSize: MapSize.Size15X15,
                gameType: GameType.Classic,
                isVisible: true,
            },
            {
                id: '2',
                name: 'map2',
                description: 'desc2',
                mapSize: MapSize.Size15X15,
                gameType: GameType.Classic,
                isVisible: true,
            },
        ];
        gameMapService.getAllGameMaps.resolves(fakeGameMaps);

        expect(await controller.getAllGameMaps(undefined, undefined, undefined)).toEqual(fakeGameMaps);
    });

    it('getAllGameMaps() should return NO_CONTENT when no game maps found', async () => {
        gameMapService.getAllGameMaps.resolves([]);

        expect(await controller.getAllGameMaps(undefined, undefined, undefined)).toEqual([]);
    });

    it('getAllGameMaps() should throw when service throws', async () => {
        gameMapService.getAllGameMaps.rejects(new Error('db error'));

        await expect(controller.getAllGameMaps(undefined, undefined, undefined)).rejects.toThrow('db error');
    });

    it('getAllGameMaps() should apply filters when provided', async () => {
        const fakeGameMaps: GameMapInfoDto[] = [
            {
                id: '1',
                name: 'map1',
                description: 'desc',
                mapSize: MapSize.Size15X15,
                gameType: GameType.Classic,
                isVisible: true,
            },
        ];
        gameMapService.getGameMapsByFilter.resolves(fakeGameMaps);

        expect(await controller.getAllGameMaps(GameType.Classic, MapSize.Size15X15, true)).toEqual(fakeGameMaps);
        expect(gameMapService.getGameMapsByFilter.calledOnce).toBe(true);
        expect(gameMapService.getGameMapsByFilter.firstCall.args[0]).toEqual({
            gameType: GameType.Classic,
            mapSize: MapSize.Size15X15,
            isVisible: true,
        });
    });

    it('getGameMap() should return the game map when found', async () => {
        const fakeGameMap: GameMapDto = {
            id: 'id1',
            name: 'map',
            description: 'desc',
            mapSize: MapSize.Size15X15,
            gameType: GameType.Classic,
            isVisible: true,
            tiles: [[0]],
            startPoints: [],
            flags: [],
        };
        gameMapService.getGameMap.resolves(fakeGameMap);

        expect(await controller.getGameMap('id1')).toEqual(fakeGameMap);
    });

    it('getGameMap() should reject with NotFound error when game map not found', async () => {
        gameMapService.getGameMap.resolves(null);

        await expect(controller.getGameMap('non-existent-id')).rejects.toEqual({
            type: ErrorType.NotFound,
            message: GameMapService.gameMapNotFoundMessage,
        });
    });

    it('getGameMap() should throw when service throws', async () => {
        gameMapService.getGameMap.rejects(new Error('db error'));

        await expect(controller.getGameMap('some-id')).rejects.toThrow('db error');
    });

    it('getTemplateGameMap() should return template map on success', async () => {
        const mapSize = MapSize.Size15X15;
        const gameType = GameType.Classic;
        const fakeTemplate: GameMapTemplateDto = {
            mapSize,
            gameType,
            tiles: Array.from({ length: 15 }, () => Array.from({ length: 15 }, () => 0)),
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

    it('setGameMapPreviewImage() should return CREATED on success', async () => {
        gameMapService.setGameMapPreviewImage.resolves();

        expect(await controller.setGameMapPreviewImage('id', { previewImage: 'img' })).toBeUndefined();
    });

    it('setGameMapPreviewImage() should throw when game map not found', async () => {
        gameMapService.setGameMapPreviewImage.rejects(new Error('could not find'));

        await expect(controller.setGameMapPreviewImage('id', { previewImage: 'img' })).rejects.toThrow('could not find');
    });

    it('setGameMapPreviewImage() should throw when data invalid', async () => {
        gameMapService.setGameMapPreviewImage.rejects(new Error('invalid'));

        await expect(controller.setGameMapPreviewImage('id', { previewImage: 'img' })).rejects.toThrow('invalid');
    });

    it('setGameMapPreviewImage() should throw on unexpected error', async () => {
        gameMapService.setGameMapPreviewImage.rejects(new Error('some error'));

        await expect(controller.setGameMapPreviewImage('id', { previewImage: 'img' })).rejects.toThrow('some error');
    });

    it('getGameMapPreviewImage() should return OK with preview when found', async () => {
        const preview: GameMapPreviewResponseDto = { id: 'id', previewImage: 'img' };
        gameMapService.getGameMapPreviewImage.resolves(preview);

        expect(await controller.getGameMapPreviewImage('id')).toEqual(preview);
    });

    it('getGameMapPreviewImage() should return NO_CONTENT when preview missing', async () => {
        gameMapService.getGameMapPreviewImage.resolves(null);

        expect(await controller.getGameMapPreviewImage('id')).toBeNull();
    });

    it('getGameMapPreviewImage() should throw on error', async () => {
        gameMapService.getGameMapPreviewImage.rejects(new Error('not find'));

        await expect(controller.getGameMapPreviewImage('id')).rejects.toThrow('not find');
    });
});
