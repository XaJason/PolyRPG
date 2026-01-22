import { Test } from '@nestjs/testing';
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose, { Connection, Model } from 'mongoose';
import { GameMapService } from './game-map.service';

import { GameMap, GameMapDocument, gameMapSchema } from '@app/model/database/game-map';
import { getConnectionToken, getModelToken, MongooseModule } from '@nestjs/mongoose';
import { MapSize } from '@app/model/enum/map-size.enum';
import { GameType } from '@app/model/enum/game-type.enum';

describe('GameMapServiceEndToEnd', () => {
    let service: GameMapService;
    let gameMapModel: Model<GameMapDocument>;
    let mongoServer: MongoMemoryServer;
    let connection: Connection;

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
            providers: [GameMapService],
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

    it('should be defined', () => {
        expect(service).toBeDefined();
        expect(gameMapModel).toBeDefined();
    });

    it('getAllGameMaps() return all game maps in database', async () => {
        const gameMap = getFakeGameMap();

        await gameMapModel.create(gameMap);

        expect((await service.getAllGameMaps()).length).toBeGreaterThan(0);
    });

    it('getGameMap() return game map with the specified id', async () => {
        const gameMap = getFakeGameMap();
        const createdGameMap = await gameMapModel.create(gameMap);

        expect(await service.getGameMap(createdGameMap._id.toString())).toEqual(expect.objectContaining(gameMap));
    });

    it('getGameMap() should return null if game map does not exist', async () => {
        expect(await service.getGameMap(getRandomId())).toBeNull();
    });

    it('getGameMapByName() return game map with the specified name', async () => {
        const gameMap = getFakeGameMap();

        await gameMapModel.create(gameMap);

        expect(await service.getGameMapByName(gameMap.name)).toEqual(expect.objectContaining(gameMap));
    });

    it('getGameMapByName() should return null if game map does not exist', async () => {
        expect(await service.getGameMapByName('NonExistentGameMap')).toBeNull();
    });

    it('getGameMapsBySize() should return game maps with the specified size', async () => {
        const gameMap1 = getFakeGameMap();
        await gameMapModel.create(gameMap1);

        const gameMap2 = getFakeGameMap();
        gameMap2.mapSize = gameMap1.mapSize;

        await gameMapModel.create(gameMap2);
        const gameMaps = await service.getGameMapsBySize(gameMap1.mapSize);

        expect(gameMaps.length).toBeGreaterThanOrEqual(2);
        gameMaps.forEach((map) => {
            expect(map.mapSize).toEqual(gameMap1.mapSize);
        });
    });

    it('getGameMapsBySize() should return empty array if no game map with the specified size', async () => {
        const gameMaps = await service.getGameMapsBySize(MapSize.Size10x10);
        expect(gameMaps.length).toEqual(0);
    });

    it('getVisibleGameMaps() should return only visible game maps', async () => {
        const gameMap1 = getFakeGameMap();
        gameMap1.visibility = true;

        await gameMapModel.create(gameMap1);

        const gameMap2 = getFakeGameMap();
        gameMap2.visibility = false;

        await gameMapModel.create(gameMap2);

        const visibleGameMaps = await service.getVisibleGameMaps();

        expect(visibleGameMaps.length).toBeGreaterThanOrEqual(1);
        visibleGameMaps.forEach((map) => {
            expect(map.visibility).toBe(true);
        });
    });

    it('getVisibleGameMaps() should return empty array if no visible game map', async () => {
        const gameMap = getFakeGameMap();
        gameMap.visibility = false;

        await gameMapModel.create(gameMap);

        const visibleGameMaps = await service.getVisibleGameMaps();

        expect(visibleGameMaps.length).toEqual(0);
    });

    it('getGameMapsByType() should return game maps with the specified type', async () => {
        const gameMap1 = getFakeGameMap();
        await gameMapModel.create(gameMap1);

        const gameMap2 = getFakeGameMap();
        gameMap2.gameType = gameMap1.gameType;
        await gameMapModel.create(gameMap2);

        const gameMaps = await service.getGameMapsByType(gameMap1.gameType);

        expect(gameMaps.length).toBeGreaterThanOrEqual(2);
        gameMaps.forEach((map) => {
            expect(map.gameType).toEqual(gameMap1.gameType);
        });
    });

    it('getGameMapsByType() should return empty array if no game map with the specified type', async () => {
        const gameMaps = await service.getGameMapsByType(GameType.CTF);
        expect(gameMaps.length).toEqual(0);
    });

    it('modifyGameMap() should modify the game map', async () => {
        const gameMap = getFakeGameMap();
        const createdGameMap = await gameMapModel.create(gameMap);

        const modifiedGameMap = { ...gameMap, description: getRandomString(), id: createdGameMap.id };
        await service.modifyGameMap(modifiedGameMap);
        const gameMapFromDB = await gameMapModel.findOne({ name: gameMap.name });

        expect(gameMapFromDB.description).toEqual(modifiedGameMap.description);
    });

    it('modifyGameMap() should fail if game map does not exist', async () => {
        const gameMap = getFakeGameMap();
        const gameMapWithId = { ...gameMap, id: getRandomId() };

        await expect(service.modifyGameMap(gameMapWithId)).rejects.toBeTruthy();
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
            ...gameMap2,
            name: gameMap1.name,
            id: createdGameMap2.id,
        };
        await expect(service.modifyGameMap(gameMap2WithDuplicateName)).rejects.toBeTruthy();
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
        expect(gameMapFromDB.toObject()).toMatchObject(gameMap);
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

        const duplicateGameMap = getFakeGameMap();
        duplicateGameMap.name = gameMap.name;

        await expect(service.addGameMap(duplicateGameMap)).rejects.toBeTruthy();
    });
});

const getFakeGameMap = (): GameMap => ({
    name: getRandomString(),
    description: getRandomString(),
    mapSize: getRandomMapSize(),
    gameType: getRandomGameType(),
    visibility: Math.random() < 1 / 2,
    tiles: [
        [0, 1],
        [1, 0],
    ],
    startPoints: [
        { x: 0, y: 0 },
        { x: 1, y: 1 },
    ],
});

const BASE_36 = 36;
const getRandomString = (): string => (Math.random() + 1).toString(BASE_36).substring(2);
const getRandomMapSize = (): MapSize => {
    const sizes = Object.values(MapSize);
    const randomIndex = Math.floor(Math.random() * sizes.length);
    return sizes[randomIndex];
};
const getRandomGameType = (): GameType => {
    const types = Object.values(GameType);
    const randomIndex = Math.floor(Math.random() * types.length);
    return types[randomIndex];
};
const getRandomId = (): string => new mongoose.Types.ObjectId().toString();
