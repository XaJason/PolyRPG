import { Test, TestingModule } from '@nestjs/testing';
import { GameMapService } from '@app/services/game-map/game-map.service';
import { createStubInstance, SinonStubbedInstance } from 'sinon';
import { GameMapController } from './game-map.controller';
import { UpdateGameMapDto } from '@app/model/dto/game-map/update-game-map.dto';
import { GameMapInfoDto } from '@app/model/dto/game-map/game-map-info.dto';
import { GameMapDto } from '@app/model/dto/game-map/game-map.dto';
import { GameMapPreviewResponseDto } from '@app/model/dto/game-map/preview-game-map.dto';
import { Response } from 'express';
import { HttpStatus } from '@nestjs/common';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { CreateGameMapDto } from '@app/model/dto/game-map/create-game-map.dto';
import { GameMapTemplateDto } from '@app/model/dto/game-map/game-map-template.dto';
import { GameMapVisibilityDto } from '@app/model/dto/game-map/game-map-visibility.dto';

describe('GameMapController', () => {
    let controller: GameMapController;
    let gameMapService: SinonStubbedInstance<GameMapService>;

    const mockCreateGameMap: CreateGameMapDto = {
        name: 'Test Map',
        description: 'A map for testing',
        mapSize: MapSize.SIZE_15X15,
        gameType: GameType.CLASSIC,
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

    function mockJsonResponse<T>(expectedStatus: HttpStatus, expectedBody?: T, expectMessage = false): Response {
        const res = {} as Response;
        res.status = (code: number) => {
            expect(code).toEqual(expectedStatus);
            return res;
        };

        res.json = (body) => {
            if (expectedBody) expect(body).toEqual(expectedBody);
            else if (expectMessage) expect(body).toHaveProperty('message');
            return res;
        };

        return res;
    }

    function mockSendResponse(expectedStatus: HttpStatus): Response {
        const res = {} as Response;
        res.status = (code: number) => {
            expect(code).toEqual(expectedStatus);
            return res;
        };
        res.send = () => res;
        return res;
    }

    it('should be defined', () => {
        expect(controller).toBeDefined();
    });

    it('getAllGameMaps() should return all game maps', async () => {
        const fakeGameMaps: GameMapInfoDto[] = [
            {
                id: '1',
                name: 'map1',
                description: 'desc1',
                mapSize: MapSize.SIZE_15X15,
                gameType: GameType.CLASSIC,
                isVisible: true,
            },
            {
                id: '2',
                name: 'map2',
                description: 'desc2',
                mapSize: MapSize.SIZE_15X15,
                gameType: GameType.CLASSIC,
                isVisible: true,
            },
        ];
        gameMapService.getAllGameMaps.resolves(fakeGameMaps);

        const res = mockJsonResponse(HttpStatus.OK, fakeGameMaps);

        await controller.getAllGameMaps(undefined, undefined, undefined, res);
    });

    it('getAllGameMaps() should return NOT_FOUND when no game maps found', async () => {
        gameMapService.getAllGameMaps.resolves([]);

        const res = mockJsonResponse(HttpStatus.NOT_FOUND, undefined, true);

        await controller.getAllGameMaps(undefined, undefined, undefined, res);
    });

    it('getAllGameMaps() should return INTERNAL_SERVER_ERROR when service throws', async () => {
        gameMapService.getAllGameMaps.rejects(new Error('db error'));

        const res = mockJsonResponse(HttpStatus.INTERNAL_SERVER_ERROR, undefined, true);

        await controller.getAllGameMaps(undefined, undefined, undefined, res);
    });

    it('getAllGameMaps() should apply filters when provided', async () => {
        const fakeGameMaps: GameMapInfoDto[] = [
            {
                id: '1',
                name: 'map1',
                description: 'desc',
                mapSize: MapSize.SIZE_15X15,
                gameType: GameType.CLASSIC,
                isVisible: true,
            },
        ];
        gameMapService.getGameMapsByFilter.resolves(fakeGameMaps);

        const res = mockJsonResponse(HttpStatus.OK, fakeGameMaps);

        await controller.getAllGameMaps(GameType.CLASSIC, MapSize.SIZE_15X15, true, res);
        expect(gameMapService.getGameMapsByFilter.calledOnce).toBe(true);
        expect(gameMapService.getGameMapsByFilter.firstCall.args[0]).toEqual({
            gameType: GameType.CLASSIC,
            mapSize: MapSize.SIZE_15X15,
            isVisible: true,
        });
    });

    it('getGameMap() should return the game map when found', async () => {
        const fakeGameMap: GameMapDto = {
            id: 'id1',
            name: 'map',
            description: 'desc',
            mapSize: MapSize.SIZE_15X15,
            gameType: GameType.CLASSIC,
            isVisible: true,
            tiles: [[0]],
            startPoints: [],
            flags: [],
        };
        gameMapService.getGameMap.resolves(fakeGameMap);

        const res = mockJsonResponse(HttpStatus.OK, fakeGameMap);

        await controller.getGameMap('some-id', res);
    });

    it('getGameMap() should return NOT_FOUND when game map not found', async () => {
        gameMapService.getGameMap.resolves(undefined);

        const res = mockJsonResponse(HttpStatus.NOT_FOUND, undefined, true);

        await controller.getGameMap('missing-id', res);
    });

    it('getGameMap() should return INTERNAL_SERVER_ERROR when service throws', async () => {
        gameMapService.getGameMap.rejects(new Error('db error'));

        const res = mockJsonResponse(HttpStatus.INTERNAL_SERVER_ERROR, undefined, true);

        await controller.getGameMap('some-id', res);
    });

    it('getTemplateGameMap() should return template map on success', async () => {
        const mapSize = MapSize.SIZE_15X15;
        const gameType = GameType.CLASSIC;
        const fakeTemplate: GameMapTemplateDto = {
            mapSize,
            gameType,
            tiles: Array.from({ length: 15 }, () => Array.from({ length: 15 }, () => 0)),
        };
        gameMapService.getTemplateGameMap.resolves(fakeTemplate);

        const res = mockJsonResponse(HttpStatus.OK, fakeTemplate);

        await controller.getTemplateGameMap(mapSize, gameType, res);
    });

    it('getTemplateGameMap() should return BAD_REQUEST on invalid map size', async () => {
        const invalidMapSize = 'InvalidSize' as MapSize;
        const gameType = GameType.CLASSIC;
        gameMapService.getTemplateGameMap.rejects(new Error('invalid map size'));

        const res = mockJsonResponse(HttpStatus.BAD_REQUEST, undefined, true);

        await controller.getTemplateGameMap(invalidMapSize, gameType, res);
    });

    it('getTemplateGameMap() should return INTERNAL_SERVER_ERROR on unexpected error', async () => {
        const gameType = GameType.CLASSIC;
        gameMapService.getTemplateGameMap.rejects(new Error('some error'));

        const res = mockJsonResponse(HttpStatus.INTERNAL_SERVER_ERROR, undefined, true);

        await controller.getTemplateGameMap(MapSize.SIZE_15X15, gameType, res);
    });

    it('createGameMap() should return CREATED with new id on success', async () => {
        gameMapService.addGameMap.resolves('new-id');

        const res = mockJsonResponse(HttpStatus.CREATED, { id: 'new-id' });

        await controller.createGameMap(mockCreateGameMap, res);
    });

    it('createGameMap() should return BAD_REQUEST when data invalid', async () => {
        gameMapService.addGameMap.rejects(new Error('invalid data'));

        const res = mockJsonResponse(HttpStatus.BAD_REQUEST, undefined, true);

        await controller.createGameMap(mockCreateGameMap as CreateGameMapDto, res);
    });

    it('createGameMap() should return INTERNAL_SERVER_ERROR on unexpected error', async () => {
        gameMapService.addGameMap.rejects(new Error('some error'));

        const res = mockJsonResponse(HttpStatus.INTERNAL_SERVER_ERROR, undefined, true);

        await controller.createGameMap(mockCreateGameMap, res);
    });

    it('createGameMap() should return CONFLICT when map name already exists', async () => {
        gameMapService.addGameMap.rejects(new Error('already exists'));

        const res = mockJsonResponse(HttpStatus.CONFLICT, undefined, true);

        await controller.createGameMap(mockCreateGameMap, res);
    });

    it('setGameMapVisibility() should return OK on success', async () => {
        gameMapService.setGameMapVisibility.resolves();

        const res = mockSendResponse(HttpStatus.OK);

        await controller.setGameMapVisibility('id', { isVisible: true } as GameMapVisibilityDto, res);
    });

    it('setGameMapVisibility() should return NOT_FOUND when game map not found', async () => {
        gameMapService.setGameMapVisibility.rejects(new Error('could not find'));

        const res = mockJsonResponse(HttpStatus.NOT_FOUND, undefined, true);

        await controller.setGameMapVisibility('id', { isVisible: true } as GameMapVisibilityDto, res);
    });

    it('setGameMapVisibility() should return BAD_REQUEST when data invalid', async () => {
        gameMapService.setGameMapVisibility.rejects(new Error('invalid'));

        const res = mockJsonResponse(HttpStatus.BAD_REQUEST, undefined, true);

        await controller.setGameMapVisibility('id', { isVisible: true } as GameMapVisibilityDto, res);
    });

    it('setGameMapVisibility() should return INTERNAL_SERVER_ERROR on unexpected error', async () => {
        gameMapService.setGameMapVisibility.rejects(new Error('some error'));

        const res = mockJsonResponse(HttpStatus.INTERNAL_SERVER_ERROR, undefined, true);

        await controller.setGameMapVisibility('id', { isVisible: true } as GameMapVisibilityDto, res);
    });

    it('deleteGameMap() should return NO_CONTENT on success', async () => {
        gameMapService.deleteGameMap.resolves();

        const res = mockSendResponse(HttpStatus.NO_CONTENT);

        await controller.deleteGameMap('id', res);
    });

    it('deleteGameMap() should return NOT_FOUND when game map not found', async () => {
        gameMapService.deleteGameMap.rejects(new Error('Could not find'));

        const res = mockJsonResponse(HttpStatus.NOT_FOUND, undefined, true);

        await controller.deleteGameMap('id', res);
    });

    it('deleteGameMap() should return INTERNAL_SERVER_ERROR on unexpected error', async () => {
        gameMapService.deleteGameMap.rejects(new Error('some error'));

        const res = mockJsonResponse(HttpStatus.INTERNAL_SERVER_ERROR, undefined, true);

        await controller.deleteGameMap('id', res);
    });

    it('modifyGameMap() should return OK on success', async () => {
        gameMapService.modifyGameMap.resolves();

        const res = mockSendResponse(HttpStatus.OK);

        await controller.modifyGameMap('id', { id: 'id' } as UpdateGameMapDto, res);
    });

    it('modifyGameMap() should return NOT_FOUND when game map not found', async () => {
        gameMapService.modifyGameMap.rejects(new Error('could not find'));

        const res = mockJsonResponse(HttpStatus.NOT_FOUND, undefined, true);

        await controller.modifyGameMap('id', { id: 'id' } as UpdateGameMapDto, res);
    });

    it('modifyGameMap() should return BAD_REQUEST when data invalid', async () => {
        gameMapService.modifyGameMap.rejects(new Error('invalid'));

        const res = mockJsonResponse(HttpStatus.BAD_REQUEST, undefined, true);

        await controller.modifyGameMap('id', { id: 'id' } as UpdateGameMapDto, res);
    });

    it('modifyGameMap() should return INTERNAL_SERVER_ERROR on unexpected error', async () => {
        gameMapService.modifyGameMap.rejects(new Error('some error'));

        const res = mockJsonResponse(HttpStatus.INTERNAL_SERVER_ERROR, undefined, true);

        await controller.modifyGameMap('id', { id: 'id' } as UpdateGameMapDto, res);
    });

    it('setGameMapPreviewImage() should return CREATED on success', async () => {
        gameMapService.setGameMapPreviewImage.resolves();

        const res = mockSendResponse(HttpStatus.CREATED);

        await controller.setGameMapPreviewImage('id', { previewImage: 'img' }, res);
    });

    it('setGameMapPreviewImage() should return NOT_FOUND when game map not found', async () => {
        gameMapService.setGameMapPreviewImage.rejects(new Error('could not find'));

        const res = mockJsonResponse(HttpStatus.NOT_FOUND, undefined, true);

        await controller.setGameMapPreviewImage('id', { previewImage: 'img' }, res);
    });

    it('setGameMapPreviewImage() should return BAD_REQUEST when data invalid', async () => {
        gameMapService.setGameMapPreviewImage.rejects(new Error('invalid'));

        const res = mockJsonResponse(HttpStatus.BAD_REQUEST, undefined, true);

        await controller.setGameMapPreviewImage('id', { previewImage: 'img' }, res);
    });

    it('setGameMapPreviewImage() should return INTERNAL_SERVER_ERROR on unexpected error', async () => {
        gameMapService.setGameMapPreviewImage.rejects(new Error('some error'));

        const res = mockJsonResponse(HttpStatus.INTERNAL_SERVER_ERROR, undefined, true);

        await controller.setGameMapPreviewImage('id', { previewImage: 'img' }, res);
    });

    it('getGameMapPreviewImage() should return OK with preview when found', async () => {
        const preview: GameMapPreviewResponseDto = { id: 'id', previewImage: 'img' };
        gameMapService.getGameMapPreviewImage.resolves(preview);

        const res = mockJsonResponse(HttpStatus.OK, preview);

        await controller.getGameMapPreviewImage('id', res);
    });

    it('getGameMapPreviewImage() should return NO_CONTENT when preview missing', async () => {
        gameMapService.getGameMapPreviewImage.rejects(new Error('does not have'));

        const res = mockJsonResponse(HttpStatus.NO_CONTENT, undefined, true);

        await controller.getGameMapPreviewImage('id', res);
    });

    it('getGameMapPreviewImage() should return NOT_FOUND on error', async () => {
        gameMapService.getGameMapPreviewImage.rejects(new Error('not find'));

        const res = mockJsonResponse(HttpStatus.NOT_FOUND, undefined, true);

        await controller.getGameMapPreviewImage('id', res);
    });
});
