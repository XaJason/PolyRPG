/**
 * AI-generated: Test strategy comments generated with AI assistance, reviewed and validated.
 *
 * TEST STRATEGY
 * Validation category: Server service logic + In-memory store
 *
 * Edge cases tested:
 * - Invalid UUID: Tested because IDs must be valid UUIDs
 * - Non-existent game (404 error): Tested because a game can be deleted between requests
 * - Partial update: Tested because update should not overwrite unspecified fields
 * - Validation errors: Tested to reject invalid DTOs
 * - Game map update ignored: Tested because updates should not mutate stored map
 * - Plain object mapping: Tested to ensure DTO conversion strips methods
 */
import { Test, TestingModule } from '@nestjs/testing';
import { GameStoreService } from './game-store.service';
import { GameMapService } from '@app/services/game-map/game-map.service';
import { PlayerService } from '@app/services/player/player.service';
import { ErrorType } from '@common/enum/error-type.enum';
import { isUUID } from 'class-validator';
import { GameMapTestHelper } from '@common/game-map.test-helper';
import { GameMapDto } from '@app/model/dto/game-map/game-map.dto';
import { GameTestHelper } from '@common/game.test-helper';
import { PlayerDto } from '@app/model/dto/player/player.dto';
import { Game } from '@common/interface/game.interface';
import { MAP_SIZES_INFOS } from '@common/constants';

import * as classTransformer from 'class-transformer';
import { GameInfoDto } from '@app/model/dto/game/game-info.dto';
import { GameDto } from '@app/model/dto/game/game.dto';
import { UpdateGameDto } from '@app/model/dto/game/update-game.dto';
import { MapSize } from '@common/enum/map-size.enum';
import { GameType } from '@common/enum/game-type.enum';
import { FullGame } from '@app/model/schema/full-game.schema';
import { GameMapPreviewResponseDto } from '@app/model/dto/game-map/preview-game-map.dto';

describe('GameStoreService', () => {
    const gameToFullGame = (game: Game): FullGame => ({
        ...game,
        previewImage: '',
    });
    const MOCK_FULL_GAME: FullGame = gameToFullGame(GameTestHelper.mockGame);

    let service: GameStoreService;
    let gameMapService: jest.Mocked<GameMapService>;
    let playerService: jest.Mocked<PlayerService>;
    let plainToInstance: jest.SpyInstance<typeof classTransformer.plainToInstance>;

    const getGamesFromService: () => FullGame[] = () => {
        return Array.from(service['games'].values());
    };

    const getGameFromService: (gameId: string) => FullGame | null = (gameId) => {
        return service['games'].get(gameId) || null;
    };

    const addGameToService: (game: FullGame) => void = (game) => {
        service['games'].set(game.id, game);
    };

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                GameStoreService,
                {
                    provide: GameMapService,
                    useValue: { getGameMap: jest.fn(), getGameMapPreviewImage: jest.fn() },
                },
                {
                    provide: PlayerService,
                    useValue: { createPlayer: jest.fn() },
                },
            ],
        }).compile();

        service = module.get<GameStoreService>(GameStoreService);
        gameMapService = module.get(GameMapService) as jest.Mocked<GameMapService>;
        playerService = module.get(PlayerService) as jest.Mocked<PlayerService>;

        plainToInstance = jest.spyOn(classTransformer, 'plainToInstance') as unknown as jest.SpyInstance<typeof classTransformer.plainToInstance>;

        jest.clearAllMocks();
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('generateGameId', () => {
        it('should generate a valid UUID', () => {
            const gameId = service['generateGameId']();
            expect(isUUID(gameId)).toBe(true);
        });
    });

    describe('getFullGame', () => {
        it('should reject for non-existent game', async () => {
            await expect(service['getFullGame']('non-existent')).rejects.toEqual({
                type: ErrorType.NotFound,
                message: GameStoreService.gameNotFoundMessage,
            });
        });

        it('should return the game for a valid game ID', async () => {
            const game = gameToFullGame(GameTestHelper.mockGame);
            addGameToService(game);

            const result = await service['getFullGame'](game.id);
            expect(result).not.toBeNull();
            expect(result.id).toBe(game.id);
        });
    });

    describe('createGame', () => {
        beforeEach(() => {
            gameMapService.getGameMap.mockResolvedValue(GameMapTestHelper.mockGameMap as GameMapDto);
            gameMapService.getGameMapPreviewImage.mockResolvedValue({ id: '', previewImage: '' } as GameMapPreviewResponseDto);
            playerService.createPlayer.mockReturnValue(Promise.resolve({ ...GameTestHelper.mockPlayer, isHost: true } as PlayerDto));
        });

        it('should create a new game successfully', async () => {
            const gameId = await service.createGame(GameTestHelper.mockPlayerInfo, GameMapTestHelper.mockGameMap.id);

            expect(gameId).toBeDefined();
            expect(gameMapService.getGameMap).toHaveBeenCalledWith(GameMapTestHelper.mockGameMap.id);
            expect(playerService.createPlayer).toHaveBeenCalledWith(GameTestHelper.mockPlayerInfo, true);
            expect(getGamesFromService().length).toBe(1);
        });

        it('should not be started', async () => {
            const gameId = await service.createGame(GameTestHelper.mockPlayerInfo, GameMapTestHelper.mockGameMap.id);
            const game = getGameFromService(gameId);

            expect(game.isStarted).toBe(false);
        });

        it('should set max and min players based on map size', async () => {
            const gameId = await service.createGame(GameTestHelper.mockPlayerInfo, GameMapTestHelper.mockGameMap.id);
            const game = getGameFromService(gameId);
            const mapSize = GameMapTestHelper.mockGameMap.mapSize as keyof typeof MAP_SIZES_INFOS;

            expect(game.maxPlayers).toBe(MAP_SIZES_INFOS[mapSize].maxPlayers);
            expect(game.minPlayers).toBe(MAP_SIZES_INFOS[mapSize].minPlayers);
        });

        it('should not be in debug mode', async () => {
            const gameId = await service.createGame(GameTestHelper.mockPlayerInfo, GameMapTestHelper.mockGameMap.id);
            const game = getGameFromService(gameId);

            expect(game.debugMode).toBe(false);
        });

        it('should have exactly one player who is the host', async () => {
            const gameId = await service.createGame(GameTestHelper.mockPlayerInfo, GameMapTestHelper.mockGameMap.id);
            const game = getGameFromService(gameId);

            expect(game.players.length).toBe(1);
            expect(game.players[0].isHost).toBe(true);
        });

        it('should have currentPlayerIndex and turnOrder initialized', async () => {
            const gameId = await service.createGame(GameTestHelper.mockPlayerInfo, GameMapTestHelper.mockGameMap.id);
            const game = getGameFromService(gameId);

            expect(game.currentPlayerIndex).toBe(0);
            expect(game.turnOrder).toEqual([]);
        });

        it('should not create two games with the same ID', async () => {
            const gameId1 = await service.createGame(GameTestHelper.mockPlayerInfo, GameMapTestHelper.mockGameMap.id);
            const gameId2 = await service.createGame(GameTestHelper.mockPlayerInfo, GameMapTestHelper.mockGameMap.id);

            expect(gameId1).not.toBe(gameId2);
        });

        it('should reject if game map is not found', async () => {
            gameMapService.getGameMap.mockResolvedValue(null);

            await expect(service.createGame(GameTestHelper.mockPlayerInfo, 'invalid-map')).rejects.toEqual({
                type: ErrorType.NotFound,
                message: expect.any(String),
            });
            expect(getGamesFromService().length).toBe(0);
        });
    });

    describe('deleteGame', () => {
        it('should delete a game', async () => {
            addGameToService(MOCK_FULL_GAME);
            const gameId = MOCK_FULL_GAME.id;

            await service.deleteGame(gameId);
            expect(getGameFromService(gameId)).toBeNull();
        });

        it('should reject when trying to delete a non-existent game', async () => {
            await expect(service.deleteGame('non-existent')).rejects.toEqual({
                type: ErrorType.NotFound,
                message: GameStoreService.gameNotFoundMessage,
            });
        });
    });

    describe('getAllGames', () => {
        it('should return empty array when no games exist', async () => {
            const games = await service.getAllGames();
            expect(games).toEqual([]);
        });

        it('should return all games that are not started', async () => {
            const game1 = gameToFullGame(GameTestHelper.mockGameWithId('game-1') as Game);
            const game2 = gameToFullGame(GameTestHelper.mockGameWithId('another-game-id') as Game);
            const game3 = { ...gameToFullGame(GameTestHelper.mockGameWithId('started-game-id') as Game), isStarted: true };
            addGameToService(game1);
            addGameToService(game2);
            addGameToService(game3);

            const games = await service.getAllGames();
            expect(games.length).toBe(2);
            expect(games[0].id).toBe(game1.id);
            expect(games[1].id).toBe(game2.id);
        });

        it('should return plain objects without methods', async () => {
            const game = MOCK_FULL_GAME;
            addGameToService(game);

            const games = await service.getAllGames();
            expect(plainToInstance).toHaveBeenCalledWith(GameInfoDto, getGamesFromService(), { excludeExtraneousValues: true });
            expect(games[0]).toBeInstanceOf(GameInfoDto);
        });
    });

    describe('getGame', () => {
        it('should reject for non-existent game', async () => {
            await expect(service.getGame('non-existent')).rejects.toEqual({
                type: ErrorType.NotFound,
                message: GameStoreService.gameNotFoundMessage,
            });
        });

        it('should return the game for a valid game ID', async () => {
            const game = MOCK_FULL_GAME;
            addGameToService(game);

            const result = await service.getGame(game.id);
            expect(result).not.toBeNull();
            expect(result.id).toBe(game.id);
        });

        it('should return plain object without methods', async () => {
            const game = MOCK_FULL_GAME;
            addGameToService(game);

            const result = await service.getGame(game.id);
            expect(plainToInstance).toHaveBeenCalledWith(GameDto, game, { excludeExtraneousValues: true });
            expect(result).toBeInstanceOf(GameDto);
        });
    });

    describe('getGameInfo', () => {
        it('should reject for non-existent game', async () => {
            await expect(service.getGameInfo('non-existent')).rejects.toEqual({
                type: ErrorType.NotFound,
                message: GameStoreService.gameNotFoundMessage,
            });
        });

        it('should return game info for a valid game ID', async () => {
            const game = MOCK_FULL_GAME;
            addGameToService(game);

            const gameInfo = await service.getGameInfo(game.id);
            expect(gameInfo).not.toBeNull();
            expect(gameInfo.id).toBe(game.id);
            expect(gameInfo.players.length).toBe(game.players.length);
            expect(gameInfo.gameMap.id).toBe(game.gameMap.id);
        });

        it('should return plain object without methods', async () => {
            const game = GameTestHelper.mockGameWithId('plain-info-game-id') as Game;
            addGameToService(gameToFullGame(game));

            const gameInfo = await service.getGameInfo('plain-info-game-id');
            const lastPlainToInstanceCall = plainToInstance.mock.calls[plainToInstance.mock.calls.length - 1];
            expect(lastPlainToInstanceCall).toEqual([GameInfoDto, expect.any(Object), { excludeExtraneousValues: true }]);
            expect(gameInfo).toBeInstanceOf(GameInfoDto);
        });
    });

    describe('getGamePreviewImage', () => {
        it('should reject for non-existent game', async () => {
            await expect(service.getGamePreviewImage('non-existent')).rejects.toEqual({
                type: ErrorType.NotFound,
                message: GameStoreService.gameNotFoundMessage,
            });
        });

        it('should return the preview image for a valid game ID', async () => {
            const game = MOCK_FULL_GAME;
            addGameToService(game);

            const previewImage = await service.getGamePreviewImage(game.id);
            expect(previewImage).toBe(game.previewImage);
        });
    });

    describe('updateGame', () => {
        it('should update an existing game', async () => {
            const game = MOCK_FULL_GAME;
            addGameToService(game);

            const updatedGameDto: UpdateGameDto = {
                id: game.id,
                isStarted: true,
                debugMode: true,
            };

            await service.updateGame(updatedGameDto);
            const updatedGame = getGameFromService(game.id);

            expect(updatedGame).not.toBeNull();
            expect(updatedGame.isStarted).toBe(true);
            expect(updatedGame.debugMode).toBe(true);
        });

        it('should reject if game does not exist', async () => {
            const nonExistentGameDto: UpdateGameDto = { id: MOCK_FULL_GAME.id, isStarted: true };

            await expect(service.updateGame(nonExistentGameDto)).rejects.toEqual({
                type: ErrorType.NotFound,
                message: GameStoreService.gameNotFoundMessage,
            });
        });

        it('should reject if validation fails', async () => {
            const game = MOCK_FULL_GAME;
            addGameToService(game);

            const invalidGameDto: Partial<UpdateGameDto> = {
                id: game.id,
                players: [],
                currentPlayerIndex: -1, // Invalid value
            };

            await expect(service.updateGame(invalidGameDto)).rejects.toEqual({
                type: ErrorType.Validation,
                message: expect.any(String),
            });
            expect(getGameFromService(game.id).currentPlayerIndex).toBe(game.currentPlayerIndex);
        });

        it('should only update provided fields', async () => {
            const game = MOCK_FULL_GAME;
            addGameToService(game);

            const partialUpdateDto: Partial<GameDto> = {
                id: game.id,
                isStarted: true,
            };

            await service.updateGame(partialUpdateDto as GameDto);
            const updatedGame = getGameFromService(game.id);

            expect(updatedGame).not.toBeNull();
            expect(updatedGame.isStarted).toBe(true);
            expect(updatedGame.debugMode).toBe(game.debugMode);
        });

        it('should ignore game map modifications in update', async () => {
            const game = MOCK_FULL_GAME;
            addGameToService(game);

            const modifiedMap: GameMapDto = {
                ...game.gameMap,
                id: 'modified-map-id',
                mapSize: game.gameMap.mapSize as MapSize,
                gameType: game.gameMap.gameType as GameType,
            };

            const updateDto: Partial<GameDto> = {
                id: game.id,
                gameMap: modifiedMap,
            };

            await service.updateGame(updateDto);
            const updatedGame = getGameFromService(game.id);

            expect(updatedGame).not.toBeNull();
            expect(updatedGame.gameMap.id).toBe(game.gameMap.id);
        });
    });
});
