/* eslint-disable max-lines -- The game map service has a lot of tests to do */
import { Test } from '@nestjs/testing';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose, { Connection, Model } from 'mongoose';
import { GameMapService } from './game-map.service';

import { GeneralGateway } from '@app/gateways/general/general.gateway';
import { GameMap, GameMapDocument, gameMapSchema } from '@app/model/database/game-map';
import { GameMapDto } from '@app/model/dto/game-map/game-map.dto';
import { GameMapPreviewResponseDto, MAX_PREVIEW_IMAGE_SIZE_BYTES } from '@app/model/dto/game-map/preview-game-map.dto';
import { UpdateGameMapDto } from '@app/model/dto/game-map/update-game-map.dto';
import { GameMapValidationService } from '@app/services/game-map/game-map-validation.service';
import { DEFAULT_TILE_TYPE, DESCRIPTION_MAX_LENGTH, MAP_SIZES_INFOS, NAME_MAX_LENGTH } from '@common/constants';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { GameMapInfo } from '@common/interface/game-map.interface';
import { MongooseModule, getConnectionToken, getModelToken } from '@nestjs/mongoose';

const RANDOM_BOOLEAN_THRESHOLD = 0.5;
const TEST_STRING_LENGTH = 1000;

describe('GameMapServiceEndToEnd', () => {
    let service: GameMapService;
    let gameMapModel: Model<GameMapDocument>;
    let mongoServer: MongoMemoryServer;
    let connection: Connection;

    const mockValidationService = {
        validateGameMap: jest.fn().mockReturnValue(null),
    };
    const mockGeneralGateway = {
        handleMessage: jest.fn(),
        server: { emit: jest.fn() },
    };

    beforeAll(async () => {
        mongoServer = await MongoMemoryServer.create();

        const module = await Test.createTestingModule({
            imports: [
                MongooseModule.forRootAsync({
                    useFactory: () => ({
                        uri: mongoServer.getUri(),
                    }),
                }),
                MongooseModule.forFeature([{ name: GameMap.name, schema: gameMapSchema }]),
            ],
            providers: [
                GameMapService,
                { provide: GeneralGateway, useValue: mockGeneralGateway },
                { provide: GameMapValidationService, useValue: mockValidationService },
            ],
        }).compile();

        service = module.get<GameMapService>(GameMapService);
        gameMapModel = module.get<Model<GameMapDocument>>(getModelToken(GameMap.name));
        connection = await module.get(getConnectionToken());
    });

    beforeEach(async () => {
        jest.restoreAllMocks();
    });

    afterEach(async () => {
        await gameMapModel.deleteMany({});
    });

    afterAll(async () => {
        await connection.close();
        await mongoServer.stop({ doCleanup: true });
    });

    it('getAllGameMaps() return all game maps in database', async () => {
        const gameMap = getFakeGameMap();

        await gameMapModel.create(gameMap);

        expect((await service.getAllGameMaps()).length).toBeGreaterThan(0);
    });

    it('getAllGameMaps() should only return values from GameMapInfo interface', async () => {
        const gameMap = getFakeGameMap();

        await gameMapModel.create(gameMap);

        const gameMaps = await service.getAllGameMaps();
        gameMaps.forEach((map) => {
            expect(map).toMatchObject<GameMapInfo>({
                id: expect.any(String),
                name: expect.any(String),
                description: expect.any(String),
                mapSize: expect.any(String),
                gameType: expect.any(String),
                isVisible: expect.any(Boolean),
            });
            ['tiles', 'startPoints', 'flags'].forEach((field) => expect(map).not.toHaveProperty(field));
        });
    });

    it('getGameMap() return game map with the specified id', async () => {
        const gameMap = getFakeGameMap();
        const createdGameMap = await gameMapModel.create(gameMap);

        const fetchedGameMap = await service.getGameMap(createdGameMap._id.toString());

        expect(fetchedGameMap).toBeDefined();
        expect(fetchedGameMap).toMatchObject<GameMapDto>({
            id: createdGameMap._id.toString(),
            name: gameMap.name,
            description: gameMap.description,
            mapSize: gameMap.mapSize,
            gameType: gameMap.gameType,
            isVisible: gameMap.isVisible,
            tiles: gameMap.tiles,
            startPoints: gameMap.startPoints,
            flags: gameMap.flags,
        });
    });

    it('getGameMap() should return null if game map does not exist', async () => {
        expect(await service.getGameMap(getRandomId())).toBeNull();
    });

    it('getGameMap() should not return fields outside of GameMapDto', async () => {
        const gameMap = getFakeGameMap();
        const createdGameMap = await gameMapModel.create(gameMap);

        const fetchedGameMap = await service.getGameMap(createdGameMap._id.toString());

        expect(fetchedGameMap.previewImage).toBeUndefined();
    });

    it('getGameMapByName() return game map with the specified name', async () => {
        const gameMap = getFakeGameMap();

        const createdGameMap = await gameMapModel.create(gameMap);

        const fetchedGameMap = await service.getGameMapByName(gameMap.name);

        expect(fetchedGameMap).toBeDefined();
        expect(fetchedGameMap).toMatchObject<GameMapDto>({
            id: createdGameMap._id.toString(),
            name: gameMap.name,
            description: gameMap.description,
            mapSize: gameMap.mapSize,
            gameType: gameMap.gameType,
            isVisible: gameMap.isVisible,
            tiles: gameMap.tiles,
            startPoints: gameMap.startPoints,
            flags: gameMap.flags,
        });
    });

    it('getGameMapByName() should return null if game map does not exist', async () => {
        expect(await service.getGameMapByName('NonExistentGameMap')).toBeNull();
    });

    it('getTemplateGameMap() should return a template game map with default tile types', async () => {
        const mapSize = MapSize.SIZE_10X10;
        const gameType = GameType.CTF;
        const template = await service.getTemplateGameMap(mapSize, gameType);

        expect(template).toBeDefined();
        expect(template.mapSize).toBe(mapSize);
        expect(template.tiles.length).toBe(MAP_SIZES_INFOS[mapSize].size);
        expect(template.tiles[0].length).toBe(MAP_SIZES_INFOS[mapSize].size);
        template.tiles.forEach((row) => {
            row.forEach((tileType) => {
                expect(tileType).toBe(DEFAULT_TILE_TYPE);
            });
        });
    });

    it('getTemplateGameMap() should fail if map size is invalid', async () => {
        await expect(service.getTemplateGameMap('INVALID_SIZE' as MapSize, GameType.CTF)).rejects.toBeTruthy();
    });

    it('setGameMapVisibility() should set the visibility of the game map', async () => {
        const gameMap = getFakeGameMap();
        const createdGameMap = await gameMapModel.create(gameMap);

        const newVisibility = !gameMap.isVisible;
        await service.setGameMapVisibility(createdGameMap._id.toString(), newVisibility);
        const gameMapFromDB = await gameMapModel.findOne({ _id: createdGameMap._id });

        expect(gameMapFromDB.isVisible).toBe(newVisibility);
    });

    it('setGameMapVisibility() should fail if game map does not exist', async () => {
        await expect(service.setGameMapVisibility('NOT AN ID', true)).rejects.toBeTruthy();
    });

    it('setGameMapVisibility() should fail if mongo query failed', async () => {
        jest.spyOn(gameMapModel, 'updateOne').mockRejectedValue('');
        const gameMap = getFakeGameMap();
        const gameMapWithId = { ...gameMap, id: getRandomId() };

        await expect(service.setGameMapVisibility(gameMapWithId.id, true)).rejects.toBeTruthy();
    });

    it('modifyGameMap() should modify the game map', async () => {
        const gameMap = getFakeGameMap();
        const createdGameMap = await gameMapModel.create(gameMap);

        const modifiedGameMap: UpdateGameMapDto = {
            id: createdGameMap._id.toString(),
            description: 'Modified Description',
        };

        await service.modifyGameMap(modifiedGameMap);
        const gameMapFromDB = await gameMapModel.findOne({ _id: createdGameMap._id });

        expect(gameMapFromDB.description).toEqual(modifiedGameMap.description);
    });

    it('modifyGameMap() should fail if game map does not exist', async () => {
        const gameMap = getFakeGameMap();
        const gameMapWithId = { ...gameMap, id: getRandomId() };

        await expect(service.modifyGameMap(gameMapWithId)).rejects.toBeTruthy();
    });

    it.each([
        ['name', { name: 'A'.repeat(NAME_MAX_LENGTH * 2) }],
        ['description', { description: 'A'.repeat(DESCRIPTION_MAX_LENGTH * 2) }],
        ['name', { name: '' }],
        ['description', { description: '' }],
        ['name', { name: ' ' }],
        ['description', { description: ' ' }],
    ])('modifyGameMap() should fail if %s is too long or too short', async (_, updates) => {
        const gameMap = getFakeGameMap();
        const createdGameMap = await gameMapModel.create(gameMap);

        const modifiedGameMap: UpdateGameMapDto = {
            id: createdGameMap._id.toString(),
            ...updates,
        };

        await expect(service.modifyGameMap(modifiedGameMap)).rejects.toBeTruthy();
    });

    it('modifyGameMap() should fail if mongo query failed', async () => {
        jest.spyOn(gameMapModel, 'updateOne').mockRejectedValue('');
        const gameMap = getFakeGameMap();
        const gameMapWithId = { ...gameMap, id: getRandomId() };

        await expect(service.modifyGameMap(gameMapWithId)).rejects.toBeTruthy();
    });

    it('modifyGameMap() should fail if the name is not unique', async () => {
        const gameMap1 = getFakeGameMap();
        const gameMap2 = getFakeGameMap();

        await gameMapModel.create(gameMap1);

        const createdGameMap2 = await gameMapModel.create(gameMap2);
        const gameMap2WithDuplicateName = {
            name: gameMap1.name,
            id: createdGameMap2.id,
        };
        await expect(service.modifyGameMap(gameMap2WithDuplicateName)).rejects.toBeTruthy();
    });

    /** Claude Opus 4.5 has been used to reduce the test lengths with the implementation of it.each */
    it.each([
        ['mapSize', { mapSize: MapSize.SIZE_15X15 }],
        ['gameType', { gameType: GameType.CLASSIC }],
        ['lastModified', { lastModified: new Date('2000-01-01') }],
    ])('modifyGameMap() should fail if %s is updated', async (_, updates) => {
        const gameMap = getFakeGameMap();
        const createdGameMap = await gameMapModel.create(gameMap);

        const modifiedGameMap = { ...gameMap, ...updates, id: createdGameMap.id };
        await expect(service.modifyGameMap(modifiedGameMap)).rejects.toBeTruthy();
    });

    it('setGameMapPreviewImage() should set the preview image of the game map', async () => {
        const gameMap = getFakeGameMap();
        const createdGameMap = await gameMapModel.create(gameMap);

        const previewImage = `data:image/png;base64,${getRandom64String(TEST_STRING_LENGTH)}`;
        await service.setGameMapPreviewImage({
            id: createdGameMap._id.toString(),
            previewImage,
        } as GameMapPreviewResponseDto);

        const gameMapFromDB = await gameMapModel.findOne({ name: gameMap.name });
        expect(gameMapFromDB.previewImage).toBe(previewImage);
    });

    it('setGameMapPreviewImage() should fail if game map does not exist', async () => {
        const previewImage = `data:image/png;base64,${getRandom64String(TEST_STRING_LENGTH)}`;
        await expect(service.setGameMapPreviewImage({ id: 'NOT AN ID', previewImage })).rejects.toBeTruthy();
    });

    it('setGameMapPreviewImage() should fail if mongo query failed', async () => {
        jest.spyOn(gameMapModel, 'updateOne').mockRejectedValue('');

        const previewImage = `data:image/png;base64,${getRandom64String(TEST_STRING_LENGTH)}`;
        await expect(service.setGameMapPreviewImage({ id: 'NOT AN ID', previewImage })).rejects.toBeTruthy();
    });

    it('setGameMapPreviewImage() should not allow preview image exceeding max size', async () => {
        const gameMap = getFakeGameMap();
        const createdGameMap = await gameMapModel.create(gameMap);

        const oversizedPreviewImage = `data:image/png;base64,${getRandom64String(MAX_PREVIEW_IMAGE_SIZE_BYTES * 2)}`;
        await expect(service.setGameMapPreviewImage({ id: createdGameMap._id.toString(), previewImage: oversizedPreviewImage })).rejects.toBeTruthy();
    });

    it('getGameMapPreviewImage() should return the preview image of the game map', async () => {
        const gameMap = getFakeGameMap();

        const previewImage = `data:image/png;base64,${getRandom64String(TEST_STRING_LENGTH)}`;
        gameMap.previewImage = previewImage;
        const createdGameMap = await gameMapModel.create(gameMap);

        const previewFromService = await service.getGameMapPreviewImage(createdGameMap._id.toString());

        expect(previewFromService).toBeDefined();
        expect(previewFromService.id).toBe(createdGameMap._id.toString());
        expect(previewFromService.previewImage).toBe(previewImage);
    });

    it('getGameMapPreviewImage() should fail if game map does not exist', async () => {
        await expect(service.getGameMapPreviewImage('NOT AN ID')).rejects.toBeTruthy();
    });

    it('getGameMapPreviewImage() should return null if game map has no preview image set', async () => {
        const gameMap = getFakeGameMap();
        gameMap.previewImage = '';
        const createdGameMap = await gameMapModel.create(gameMap);

        const previewFromService = await service.getGameMapPreviewImage(createdGameMap._id.toString());
        expect(previewFromService).toBeNull();
    });

    it('deleteGameMap() should delete the game map', async () => {
        const gameMap = getFakeGameMap();
        const createdGameMap = await gameMapModel.create(gameMap);

        await service.deleteGameMap(createdGameMap._id.toString());

        const gameMapFromDB = await gameMapModel.findOne({ name: gameMap.name });
        expect(gameMapFromDB).toBeNull();
    });

    it('deleteGameMap() should fail if game map does not exist', async () => {
        await expect(service.deleteGameMap('NOT AN ID')).rejects.toBeTruthy();
    });

    it('deleteGameMap() should fail if mongo query failed', async () => {
        jest.spyOn(gameMapModel, 'deleteOne').mockRejectedValue('');
        await expect(service.deleteGameMap('NOT AN ID')).rejects.toBeTruthy();
    });

    it('addGameMap() should add the game map and return its id', async () => {
        const gameMap = getFakeGameMap();
        const returnedId = await service.addGameMap(gameMap);
        const gameMapFromDB = await gameMapModel.findOne({ _id: returnedId });

        expect(gameMapFromDB).toBeDefined();
        expect(returnedId).toBeDefined();
        expect(typeof returnedId).toBe('string');
    });

    it('addGameMap() should fail if mongo query failed', async () => {
        jest.spyOn(gameMapModel, 'create').mockRejectedValue('');

        const gameMap = getFakeGameMap();

        await expect(service.addGameMap(gameMap)).rejects.toBeTruthy();
    });

    it('addGameMap() should fail if the name is not unique', async () => {
        const gameMap = getFakeGameMap();

        await gameMapModel.create(gameMap);

        await expect(service.addGameMap(gameMap)).rejects.toBeTruthy();
    });

    it('getGameMapsByFilter() should filter by map size, game type and isVisible', async () => {
        const gameMap1 = getFakeGameMap();
        gameMap1.mapSize = MapSize.SIZE_10X10;
        gameMap1.gameType = GameType.CTF;
        gameMap1.isVisible = true;

        const gameMap2 = getFakeGameMap();
        gameMap2.mapSize = MapSize.SIZE_20X20;
        gameMap2.gameType = GameType.CTF;
        gameMap2.isVisible = false;

        await gameMapModel.create(gameMap1);
        await gameMapModel.create(gameMap2);

        const filteredMaps = await service.getGameMapsByFilter({
            mapSize: MapSize.SIZE_10X10,
            gameType: GameType.CTF,
            isVisible: true,
        });

        expect(filteredMaps.length).toBe(1);
        expect(filteredMaps[0]).toMatchObject({
            name: gameMap1.name,
            mapSize: MapSize.SIZE_10X10,
            gameType: GameType.CTF,
            isVisible: true,
        });
    });

    it('getGameMapsByFilter() should return all maps if no filter is provided', async () => {
        const gameMap1 = getFakeGameMap();
        const gameMap2 = getFakeGameMap();

        await gameMapModel.create(gameMap1);
        await gameMapModel.create(gameMap2);

        const filteredMaps = await service.getGameMapsByFilter({});

        expect(filteredMaps.length).toBe(2);
    });

    it('getGameMapsByFilter() should return an empty array if no map matches the filter', async () => {
        const gameMap1 = getFakeGameMap();
        gameMap1.mapSize = MapSize.SIZE_10X10;

        const gameMap2 = getFakeGameMap();
        gameMap2.mapSize = MapSize.SIZE_20X20;

        await gameMapModel.create(gameMap1);
        await gameMapModel.create(gameMap2);

        const filteredMaps = await service.getGameMapsByFilter({ mapSize: MapSize.SIZE_15X15 });

        expect(filteredMaps.length).toBe(0);
    });
});

const getFakeGameMap = (): GameMap => {
    const gameType: GameType = getRandomGameType();
    const flags =
        gameType === GameType.CTF
            ? [
                  { x: 0, y: 1 },
                  { x: 1, y: 0 },
              ]
            : [];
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
        startPoints: [
            { x: 0, y: 0 },
            { x: 1, y: 1 },
        ],
        flags,
        previewImage: '',
    };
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
