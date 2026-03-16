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
/* eslint-disable max-lines -- The game-store service has a lot of tests to do */
import { DomainEvents } from '@app/enum/domain-events.enum';
import { GameTestHelper } from '@app/game.test-helper';
import { GameMapDto } from '@app/model/dto/game-map/game-map.dto';
import { PlayerDto } from '@app/model/dto/player/player.dto';
import { GameMapService } from '@app/services/game-map/game-map.service';
import {
    buildPlayerKickedLobbyMessage,
    GAME_CLOSED_MESSAGE,
    GAME_IS_FULL_MESSAGE,
    GAME_IS_STARTED_MESSAGE,
    GAME_NOT_FOUND_MESSAGE,
    GAME_REQUIRES_MINIMUM_PLAYERS_MESSAGE,
    LAST_PLAYER_STANDING_MESSAGE,
} from '@app/constants/game-store.errors.constants';
import { updateTurnOrder } from '@app/services/game/store/helpers/game-store-state.helper';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { MAP_SIZES_INFOS } from '@common/constants';
import { ErrorType } from '@common/enum/error-type.enum';
import { GameMapTestHelper } from '@common/game-map.test-helper';
import { Game } from '@common/interface/game.interface';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Test, TestingModule } from '@nestjs/testing';
import { isUUID } from 'class-validator';

import { GameMapPreviewResponseDto } from '@app/model/dto/game-map/preview-game-map.dto';
import { GameInfoDto } from '@app/model/dto/game/game-info.dto';
import { GameDto } from '@app/model/dto/game/game.dto';
import { UpdateGameDto } from '@app/model/dto/game/update-game.dto';
import { FullGame } from '@app/model/schema/full-game.interface';
import { UNAUTHORIZED_REQUEST_MESSAGE } from '@app/constants/error.constants';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import * as classTransformer from 'class-transformer';

describe('GameStoreService', () => {
    const gameToFullGame = (game: Game): FullGame => ({
        ...game,
        previewImage: '',
        selectedAvatars: new Set(),
    });
    const MOCK_FULL_GAME: FullGame = gameToFullGame(GameTestHelper.mockGame);

    let service: GameStoreService;
    let gameMapService: jest.Mocked<GameMapService>;
    let playerService: jest.Mocked<PlayerService>;
    let socketEmitService: jest.Mocked<SocketEmitService>;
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
                    useValue: {
                        createPlayer: jest.fn(),
                        canInsertPlayer: jest.fn(),
                        resolveUniqueName: jest.fn(),
                        getPlayerAndGameFromSocketId: jest.fn(),
                        getSocketIdFromPlayerId: jest.fn(),
                        unregisterPlayerSocket: jest.fn(),
                        removePlayerSocket: jest.fn(),
                        kickPlayer: jest.fn(),
                    },
                },
                {
                    provide: EventEmitter2,
                    useValue: { emitAsync: jest.fn().mockResolvedValue([]) },
                },
                {
                    provide: SocketEmitService,
                    useValue: {
                        emitAvailableGamesUpdate: jest.fn(),
                        emitUpdateGame: jest.fn(),
                        emitLobbyNotification: jest.fn(),
                        emitPlayerJoined: jest.fn(),
                        emitAvatarTaken: jest.fn(),
                        emitTakenAvatars: jest.fn(),
                        emitPlayerDisconnected: jest.fn(),
                        emitAvatarReleased: jest.fn(),
                        emitClosedGameRoom: jest.fn(),
                        emitClosedGameRoomToLobby: jest.fn(),
                        emitDebugInfo: jest.fn(),
                    },
                },
            ],
        }).compile();

        service = module.get<GameStoreService>(GameStoreService);
        gameMapService = module.get(GameMapService) as jest.Mocked<GameMapService>;
        playerService = module.get(PlayerService) as jest.Mocked<PlayerService>;
        socketEmitService = module.get(SocketEmitService) as jest.Mocked<SocketEmitService>;

        plainToInstance = jest.spyOn(classTransformer, 'plainToInstance') as unknown as jest.SpyInstance<typeof classTransformer.plainToInstance>;
        jest.spyOn(service, 'updateGameState');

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
                message: GAME_NOT_FOUND_MESSAGE,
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

    describe('updateTurnOrder', () => {
        let game: FullGame;
        const players = [
            { ...GameTestHelper.mockPlayer, id: 'player-1', stats: { ...GameTestHelper.mockPlayer.stats, speed: 5 } },
            { ...GameTestHelper.mockPlayer, id: 'player-2', stats: { ...GameTestHelper.mockPlayer.stats, speed: 3 } },
            { ...GameTestHelper.mockPlayer, id: 'player-3', stats: { ...GameTestHelper.mockPlayer.stats, speed: 7 } },
        ];
        beforeEach(() => {
            game = gameToFullGame(GameTestHelper.mockGame);
            game.players = players;
        });

        it('should update the turn order of the game', () => {
            updateTurnOrder(game);

            expect(game.turnOrder.length).toBe(game.players.length);
            expect(game.turnOrder).toEqual(expect.arrayContaining(players.map((p) => p.id)));
        });

        it('should base the turn order on player speed', () => {
            updateTurnOrder(game);

            const expectedTurnOrder = [...game.players].sort((a, b) => b.stats.speed - a.stats.speed).map((p) => p.id);
            expect(game.turnOrder).toEqual(expectedTurnOrder);
        });

        it('should randomize order of players with same speed', () => {
            const sameSpeedPlayers = [
                { ...GameTestHelper.mockPlayer, id: 'player-1', stats: { ...GameTestHelper.mockPlayer.stats, speed: 5 } },
                { ...GameTestHelper.mockPlayer, id: 'player-2', stats: { ...GameTestHelper.mockPlayer.stats, speed: 5 } },
                { ...GameTestHelper.mockPlayer, id: 'player-3', stats: { ...GameTestHelper.mockPlayer.stats, speed: 4 } },
            ];
            const turnOrders = new Set<string>();
            const ITERATIONS = 20;
            for (let i = 0; i < ITERATIONS; i++) {
                game.players = sameSpeedPlayers;
                updateTurnOrder(game);
                turnOrders.add(game.turnOrder.join(','));
                expect(game.turnOrder.length).toBe(game.players.length);
            }

            // We expect to have all permutations of the two players with same speed
            expect(turnOrders.size).toBe(2);
            expect(game.turnOrder.at(-1)).toBe('player-3'); // The slowest player should always be last
        });
    });

    describe('createGame', () => {
        beforeEach(() => {
            gameMapService.getGameMap.mockResolvedValue(GameMapTestHelper.mockGameMap as GameMapDto);
            gameMapService.getGameMapPreviewImage.mockResolvedValue({ id: '', previewImage: '' } as GameMapPreviewResponseDto);
            playerService.createPlayer.mockReturnValue(Promise.resolve({ ...GameTestHelper.mockPlayer, isHost: true } as PlayerDto));
            jest.clearAllMocks();
        });

        const createTestGame = async () => {
            const { gameId } = await service.createGame(GameTestHelper.mockPlayerInfo, GameMapTestHelper.mockGameMap.id);
            return { gameId, game: await getGameFromService(gameId) };
        };

        it('should create a new game successfully', async () => {
            const { gameId, player } = await service.createGame(GameTestHelper.mockPlayerInfo, GameMapTestHelper.mockGameMap.id);

            expect(gameId).toBeDefined();
            expect(player).toBeDefined();
            expect(player.isHost).toBe(true);
            expect(gameMapService.getGameMap).toHaveBeenCalledWith(GameMapTestHelper.mockGameMap.id);
            expect(playerService.createPlayer).toHaveBeenCalledWith(GameTestHelper.mockPlayerInfo, true);
            expect(getGamesFromService().length).toBe(1);
        });

        it('should emit available games update exactly once after creating game', async () => {
            await service.createGame(GameTestHelper.mockPlayerInfo, GameMapTestHelper.mockGameMap.id);

            expect(service.updateGameState).toHaveBeenCalledTimes(1);
        });

        it.each([
            { property: 'isStarted' as const, expectedValue: false },
            { property: 'debugMode' as const, expectedValue: false },
            { property: 'currentPlayerIndex' as const, expectedValue: 0 },
        ])('should have $property set to $expectedValue', async ({ property, expectedValue }) => {
            const { game } = await createTestGame();
            expect(game[property]).toBe(expectedValue);
        });

        it('should have turnOrder initialized to empty array', async () => {
            const { game } = await createTestGame();
            expect(game.turnOrder).toEqual([]);
        });

        it('should set max and min players based on map size', async () => {
            const { game } = await createTestGame();
            const mapSize = GameMapTestHelper.mockGameMap.mapSize as keyof typeof MAP_SIZES_INFOS;

            expect(game.maxPlayers).toBe(MAP_SIZES_INFOS[mapSize].maxPlayers);
            expect(game.minPlayers).toBe(MAP_SIZES_INFOS[mapSize].minPlayers);
        });

        it('should have exactly one player who is the host', async () => {
            const { game } = await createTestGame();

            expect(game.players.length).toBe(1);
            expect(game.players[0].isHost).toBe(true);
        });

        it('should not create two games with the same ID', async () => {
            const res1 = await service.createGame(GameTestHelper.mockPlayerInfo, GameMapTestHelper.mockGameMap.id);
            const res2 = await service.createGame(GameTestHelper.mockPlayerInfo, GameMapTestHelper.mockGameMap.id);

            expect(res1.gameId).not.toBe(res2.gameId);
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

        it('should notify lobby and unregister each player before deleting game', async () => {
            addGameToService(MOCK_FULL_GAME);

            await service.deleteGame(MOCK_FULL_GAME.id);

            expect(socketEmitService.emitClosedGameRoomToLobby).toHaveBeenCalledTimes(1);
            expect(socketEmitService.emitClosedGameRoomToLobby).toHaveBeenCalledWith(MOCK_FULL_GAME.id, { reason: GAME_CLOSED_MESSAGE });
            for (const player of MOCK_FULL_GAME.players) {
                expect(playerService.unregisterPlayerSocket).toHaveBeenCalledWith(MOCK_FULL_GAME.id, player.id);
            }
        });

        it('should notify lobby and unregister each player before deleting game', async () => {
            addGameToService(MOCK_FULL_GAME);

            await service.deleteGame(MOCK_FULL_GAME.id);

            expect(socketEmitService.emitClosedGameRoomToLobby).toHaveBeenCalledTimes(1);
            expect(socketEmitService.emitClosedGameRoomToLobby).toHaveBeenCalledWith(MOCK_FULL_GAME.id, { reason: GAME_CLOSED_MESSAGE });
            for (const player of MOCK_FULL_GAME.players) {
                expect(playerService.unregisterPlayerSocket).toHaveBeenCalledWith(MOCK_FULL_GAME.id, player.id);
            }
        });

        it('should emit available games update exactly once after deleting game', async () => {
            addGameToService(MOCK_FULL_GAME);

            await service.deleteGame(MOCK_FULL_GAME.id);

            expect(socketEmitService.emitAvailableGamesUpdate).toHaveBeenCalledTimes(1);
        });

        it('should not emit when deleting non-existent game', async () => {
            await expect(service.deleteGame('non-existent')).rejects.toEqual({
                type: ErrorType.NotFound,
                message: GAME_NOT_FOUND_MESSAGE,
            });

            expect(socketEmitService.emitAvailableGamesUpdate).not.toHaveBeenCalled();
        });

        it('should reject when trying to delete a non-existent game', async () => {
            await expect(service.deleteGame('non-existent')).rejects.toEqual({
                type: ErrorType.NotFound,
                message: GAME_NOT_FOUND_MESSAGE,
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
                message: GAME_NOT_FOUND_MESSAGE,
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
                message: GAME_NOT_FOUND_MESSAGE,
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
                message: GAME_NOT_FOUND_MESSAGE,
            });
        });

        it('should return the preview image for a valid game ID', async () => {
            const game = MOCK_FULL_GAME;
            addGameToService(game);

            const previewImage = await service.getGamePreviewImage(game.id);
            expect(previewImage).toBe(game.previewImage);
        });
    });

    describe('updateGameState', () => {
        it('should update game state and emit correct signals', () => {
            const game = { ...MOCK_FULL_GAME, id: 'update-game-state-id' };
            addGameToService(game);
            const updatedGame = { ...game, isStarted: !game.isStarted };

            service.updateGameState(game.id, updatedGame);

            expect(socketEmitService.emitUpdateGame).toHaveBeenCalledWith({ game: updatedGame });
            expect(socketEmitService.emitAvailableGamesUpdate).toHaveBeenCalled();
        });

        it('should emit both update signals exactly once', () => {
            const game = { ...MOCK_FULL_GAME, id: 'emit-both-signals-id' };
            addGameToService(game);
            const updatedGame = { ...game, isStarted: !game.isStarted };

            service.updateGameState(game.id, updatedGame);

            expect(socketEmitService.emitUpdateGame).toHaveBeenCalledTimes(1);
            expect(socketEmitService.emitAvailableGamesUpdate).toHaveBeenCalledTimes(1);
        });

        it('should emit in the correct order', () => {
            const game = { ...MOCK_FULL_GAME, id: 'emit-order-id' };
            addGameToService(game);
            const updatedGame = { ...game, isStarted: !game.isStarted };

            service.updateGameState(game.id, updatedGame);

            const updateGameCall = socketEmitService.emitUpdateGame.mock.invocationCallOrder[0];
            const availableGamesCall = socketEmitService.emitAvailableGamesUpdate.mock.invocationCallOrder[0];

            expect(updateGameCall).toBeLessThan(availableGamesCall);
        });

        it('should emit signal if it is a new game', () => {
            const game = { ...MOCK_FULL_GAME, id: 'new-game-id' };
            service.updateGameState(game.id, game);
            expect(socketEmitService.emitUpdateGame).toHaveBeenCalledWith({ game });
            expect(socketEmitService.emitAvailableGamesUpdate).toHaveBeenCalled();
        });

        it('should emit available games update when player count changes on a mutated game reference', () => {
            const game = {
                ...MOCK_FULL_GAME,
                id: 'mutated-player-count-id',
                players: [...MOCK_FULL_GAME.players],
            };
            addGameToService(game);

            const previousState = { isStarted: game.isStarted, playerCount: game.players.length };
            game.players.push({
                ...GameTestHelper.mockPlayer,
                id: 'added-player-id',
                state: { ...GameTestHelper.mockPlayer.state },
            });

            service.updateGameState(game.id, game, previousState);

            expect(socketEmitService.emitAvailableGamesUpdate).toHaveBeenCalledTimes(1);
        });

        it('should not emit available games update when game started and player count are unchanged', () => {
            const game = { ...MOCK_FULL_GAME, id: 'unchanged-state-id' };
            addGameToService(game);

            const previousState = { isStarted: game.isStarted, playerCount: game.players.length };
            service.updateGameState(game.id, game, previousState);

            expect(socketEmitService.emitUpdateGame).toHaveBeenCalledTimes(1);
            expect(socketEmitService.emitAvailableGamesUpdate).not.toHaveBeenCalled();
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

        it('should emit correct signals exactly once when updating game', async () => {
            const game = MOCK_FULL_GAME;
            addGameToService(game);

            const updatedGameDto: UpdateGameDto = { id: game.id, isStarted: true };

            await service.updateGame(updatedGameDto);

            expect(socketEmitService.emitAvailableGamesUpdate).toHaveBeenCalledTimes(1);
            expect(socketEmitService.emitUpdateGame).toHaveBeenCalledTimes(1);
            expect(socketEmitService.emitUpdateGame).toHaveBeenCalledWith({ game: expect.any(Object) });
        });

        it('should not emit signals when update fails', async () => {
            const nonExistentGameDto: UpdateGameDto = { id: MOCK_FULL_GAME.id, isStarted: true };

            await expect(service.updateGame(nonExistentGameDto)).rejects.toEqual({
                type: ErrorType.NotFound,
                message: GAME_NOT_FOUND_MESSAGE,
            });

            expect(socketEmitService.emitAvailableGamesUpdate).not.toHaveBeenCalled();
            expect(socketEmitService.emitUpdateGame).not.toHaveBeenCalled();
        });

        it('should reject if game does not exist', async () => {
            const nonExistentGameDto: UpdateGameDto = { id: MOCK_FULL_GAME.id, isStarted: true };

            await expect(service.updateGame(nonExistentGameDto)).rejects.toEqual({
                type: ErrorType.NotFound,
                message: GAME_NOT_FOUND_MESSAGE,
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
                messages: expect.any(Array),
            });
            expect(getGameFromService(game.id).currentPlayerIndex).toBe(game.currentPlayerIndex);
        });

        it('should reject when starting a game with fewer than two players', async () => {
            const game = { ...MOCK_FULL_GAME, players: [GameTestHelper.mockHostPlayer] };
            addGameToService(game);

            await expect(service.updateGame({ id: game.id, isStarted: true })).rejects.toEqual({
                type: ErrorType.Conflict,
                message: GAME_REQUIRES_MINIMUM_PLAYERS_MESSAGE,
            });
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

    describe('addPlayerToGame', () => {
        let initialLength: number;
        let game: FullGame;
        let createdPlayer: PlayerDto;

        beforeEach(() => {
            game = { ...MOCK_FULL_GAME, players: [...MOCK_FULL_GAME.players] };
            initialLength = game.players.length;
            addGameToService(game);

            createdPlayer = { ...GameTestHelper.mockPlayer, id: 'new-player-id', name: GameTestHelper.mockPlayerInfo.name } as PlayerDto;
            playerService.createPlayer.mockResolvedValue(createdPlayer);
            playerService.canInsertPlayer.mockResolvedValue(null);
            playerService.resolveUniqueName.mockImplementation((name: string) => name);
            jest.clearAllMocks();
        });

        it('should add a player to the game', async () => {
            await service.addPlayerToGame(GameTestHelper.mockPlayerInfo, game.id);
            const updatedGame = getGameFromService(game.id);

            expect(updatedGame).not.toBeNull();
            expect(updatedGame.players.length).toBe(initialLength + 1);
            expect(updatedGame.players[updatedGame.players.length - 1].id).toBe(createdPlayer.id);
        });

        it('should call resolveUniqueName after creating the player to avoid exceeding DTO limits', async () => {
            playerService.resolveUniqueName.mockReturnValue('ResolvedName');

            await service.addPlayerToGame(GameTestHelper.mockPlayerInfo, game.id);

            expect(playerService.createPlayer).toHaveBeenCalledWith(expect.objectContaining({ name: GameTestHelper.mockPlayerInfo.name }), false);
            expect(playerService.resolveUniqueName).toHaveBeenCalledWith(GameTestHelper.mockPlayerInfo.name, game.players);
        });

        it('should emit all four signals exactly once when adding player', async () => {
            await service.addPlayerToGame(GameTestHelper.mockPlayerInfo, game.id);

            expect(socketEmitService.emitPlayerJoined).toHaveBeenCalledTimes(1);
            expect(service.updateGameState).toHaveBeenCalledTimes(1);
            expect(socketEmitService.emitUpdateGame).toHaveBeenCalledTimes(1);
            expect(socketEmitService.emitAvatarTaken).toHaveBeenCalledTimes(1);
        });

        it('should emit signals with correct payloads', async () => {
            await service.addPlayerToGame(GameTestHelper.mockPlayerInfo, game.id);

            expect(socketEmitService.emitPlayerJoined).toHaveBeenCalledWith(game.id, { player: createdPlayer });
            expect(socketEmitService.emitAvatarTaken).toHaveBeenCalledWith(game.id, { avatarIndex: createdPlayer.avatarIndex });
        });

        it('should emit all signals with correct game ID', async () => {
            await service.addPlayerToGame(GameTestHelper.mockPlayerInfo, game.id);

            expect(socketEmitService.emitPlayerJoined).toHaveBeenCalledWith(game.id, expect.any(Object));
            expect(socketEmitService.emitUpdateGame).toHaveBeenCalledWith(expect.any(Object));
            expect(socketEmitService.emitAvatarTaken).toHaveBeenCalledWith(game.id, expect.any(Object));
        });

        it('should update turn order after adding a player', async () => {
            await service.addPlayerToGame(GameTestHelper.mockPlayerInfo, game.id);
            const updatedGame = getGameFromService(game.id);

            expect(updatedGame.turnOrder.length).toBe(updatedGame.players.length);
            expect(updatedGame.turnOrder).toEqual(
                expect.arrayContaining([GameTestHelper.mockHostPlayer.id, GameTestHelper.mockPlayer.id, 'new-player-id']),
            );
        });

        it('should not emit signals when game does not exist', async () => {
            await expect(service.addPlayerToGame(GameTestHelper.mockPlayerInfo, 'non-existent')).rejects.toEqual({
                type: ErrorType.NotFound,
                message: GAME_NOT_FOUND_MESSAGE,
            });

            expect(socketEmitService.emitPlayerJoined).not.toHaveBeenCalled();
            expect(socketEmitService.emitAvailableGamesUpdate).not.toHaveBeenCalled();
            expect(socketEmitService.emitUpdateGame).not.toHaveBeenCalled();
            expect(socketEmitService.emitAvatarTaken).not.toHaveBeenCalled();
        });

        it.each([
            {
                setup: 'game is already started',
                editGame: (g: FullGame) => {
                    g.isStarted = true;
                },
                expectedMessage: GAME_IS_STARTED_MESSAGE,
            },
            {
                setup: 'game is full',
                editGame: (g: FullGame) => {
                    g.maxPlayers = 2;
                },
                expectedMessage: GAME_IS_FULL_MESSAGE,
            },
        ])('should throw if the $setup', async ({ editGame, expectedMessage }) => {
            editGame(game);

            await expect(service.addPlayerToGame(GameTestHelper.mockPlayerInfo, game.id)).rejects.toEqual({
                type: ErrorType.Conflict,
                message: expectedMessage,
            });

            expect(socketEmitService.emitPlayerJoined).not.toHaveBeenCalled();
            expect(socketEmitService.emitAvailableGamesUpdate).not.toHaveBeenCalled();
        });

        it.each([
            {
                scenario: 'player creation fails',
                mockSetup: () => playerService.createPlayer.mockRejectedValue({ error: 'creation error' }),
                expectedError: { error: 'creation error' },
            },
            {
                scenario: 'player cannot be inserted',
                mockSetup: () => playerService.canInsertPlayer.mockResolvedValue({ type: ErrorType.Validation, messages: ['validation error'] }),
                expectedError: { type: ErrorType.Validation, messages: ['validation error'] },
            },
        ])('should throw if $scenario', async ({ mockSetup, expectedError }) => {
            mockSetup();

            await expect(service.addPlayerToGame(GameTestHelper.mockPlayerInfo, game.id)).rejects.toEqual(expectedError);

            expect(socketEmitService.emitPlayerJoined).not.toHaveBeenCalled();
            expect(socketEmitService.emitAvailableGamesUpdate).not.toHaveBeenCalled();
        });
    });

    describe('handlePlayerSocketDisconnected', () => {
        it('should remove player from game when socket disconnects', async () => {
            const game = { ...MOCK_FULL_GAME, players: [GameTestHelper.mockHostPlayer, GameTestHelper.mockPlayer] };
            addGameToService(game);
            playerService.getPlayerAndGameFromSocketId = jest.fn().mockReturnValue(null);

            await service.handlePlayerSocketDisconnected({ socketId: 'test-socket-id' });

            expect(playerService.removePlayerSocket).toHaveBeenCalledWith('test-socket-id');
        });

        it('should unregister host socket exactly once on host disconnect', async () => {
            const game = { ...MOCK_FULL_GAME, players: [GameTestHelper.mockHostPlayer] };
            addGameToService(game);
            const playerId = GameTestHelper.mockHostPlayer.id;
            playerService.getPlayerAndGameFromSocketId = jest.fn().mockReturnValue({ gameId: game.id, playerId });

            await service.handlePlayerSocketDisconnected({ socketId: 'test-socket-id' });

            expect(playerService.unregisterPlayerSocket).toHaveBeenCalledTimes(1);
            expect(playerService.unregisterPlayerSocket).toHaveBeenCalledWith(game.id, playerId);
            expect(playerService.removePlayerSocket).not.toHaveBeenCalled();
        });

        it('should not close room when host disconnects from a started game', async () => {
            const game = {
                ...MOCK_FULL_GAME,
                isStarted: true,
                players: [
                    { ...GameTestHelper.mockHostPlayer, state: { ...GameTestHelper.mockHostPlayer.state } },
                    { ...GameTestHelper.mockPlayer, state: { ...GameTestHelper.mockPlayer.state } },
                ],
            };
            addGameToService(game);
            const playerId = GameTestHelper.mockHostPlayer.id;
            playerService.getPlayerAndGameFromSocketId = jest.fn().mockReturnValue({ gameId: game.id, playerId });

            await service.handlePlayerSocketDisconnected({ socketId: 'test-socket-id' });

            expect(socketEmitService.emitClosedGameRoomToLobby).not.toHaveBeenCalled();
            expect(playerService.removePlayerSocket).toHaveBeenCalledWith('test-socket-id');
        });

        it('should disable debug mode when host disconnects from a started game', async () => {
            const game = {
                ...MOCK_FULL_GAME,
                isStarted: true,
                debugMode: true,
                players: [
                    { ...GameTestHelper.mockHostPlayer, isHost: true, state: { ...GameTestHelper.mockHostPlayer.state } },
                    { ...GameTestHelper.mockPlayer, isHost: false, state: { ...GameTestHelper.mockPlayer.state } },
                ],
                turnOrder: [GameTestHelper.mockHostPlayer.id, GameTestHelper.mockPlayer.id],
            };
            addGameToService(game);
            playerService.getPlayerAndGameFromSocketId = jest.fn().mockReturnValue({ gameId: game.id, playerId: GameTestHelper.mockHostPlayer.id });

            await service.handlePlayerSocketDisconnected({ socketId: 'test-socket-id' });

            expect(socketEmitService.emitDebugInfo).toHaveBeenCalledWith(game.id, { isDebugActive: false });
        });

        it('should close game and notify last remaining player when all others left a started game', async () => {
            const lastPlayer = { ...GameTestHelper.mockHostPlayer, state: { ...GameTestHelper.mockHostPlayer.state } };
            const leavingPlayer = { ...GameTestHelper.mockPlayer, state: { ...GameTestHelper.mockPlayer.state } };
            const game = { ...MOCK_FULL_GAME, isStarted: true, players: [lastPlayer, leavingPlayer] };
            addGameToService(game);
            playerService.getPlayerAndGameFromSocketId = jest.fn().mockReturnValue({ gameId: game.id, playerId: leavingPlayer.id });
            playerService.getSocketIdFromPlayerId = jest.fn().mockReturnValue('last-player-socket');

            await service.handlePlayerSocketDisconnected({ socketId: 'leaving-socket-id' });

            expect(socketEmitService.emitClosedGameRoom).toHaveBeenCalledWith('last-player-socket', game.id, {
                reason: LAST_PLAYER_STANDING_MESSAGE,
            });
            expect(playerService.unregisterPlayerSocket).toHaveBeenCalledWith(game.id, lastPlayer.id);
        });

        it('should not emit signal when socket ID not found', async () => {
            playerService.getPlayerAndGameFromSocketId = jest.fn().mockReturnValue(null);

            await service.handlePlayerSocketDisconnected({ socketId: 'unknown-socket-id' });

            expect(socketEmitService.emitPlayerDisconnected).not.toHaveBeenCalled();
        });

        it('should call removePlayerSocket exactly once', async () => {
            playerService.getPlayerAndGameFromSocketId = jest.fn().mockReturnValue(null);

            await service.handlePlayerSocketDisconnected({ socketId: 'test-socket-id' });

            expect(playerService.removePlayerSocket).toHaveBeenCalledTimes(1);
            expect(playerService.removePlayerSocket).toHaveBeenCalledWith('test-socket-id');
        });
    });

    describe('removePlayerFromGame', () => {
        it('should reject when requester socket does not map to player in game', async () => {
            const game = { ...MOCK_FULL_GAME, players: [GameTestHelper.mockHostPlayer, GameTestHelper.mockPlayer] };
            addGameToService(game);
            playerService.getPlayerAndGameFromSocketId.mockReturnValue(null);

            await expect(service.removePlayerFromGame(game.id, GameTestHelper.mockPlayer.id, 'bad-socket-id')).rejects.toEqual({
                type: ErrorType.Forbidden,
                message: UNAUTHORIZED_REQUEST_MESSAGE,
            });
        });

        it('should reject when non-host requester removes another player', async () => {
            const game = { ...MOCK_FULL_GAME, players: [GameTestHelper.mockHostPlayer, GameTestHelper.mockPlayer] };
            addGameToService(game);
            playerService.getPlayerAndGameFromSocketId.mockReturnValue({ gameId: game.id, playerId: GameTestHelper.mockPlayer.id });

            await expect(service.removePlayerFromGame(game.id, GameTestHelper.mockHostPlayer.id, 'player-socket-id')).rejects.toEqual({
                type: ErrorType.Forbidden,
                message: UNAUTHORIZED_REQUEST_MESSAGE,
            });
        });

        it('should remove player when requester socket maps to same player and game', async () => {
            const game = { ...MOCK_FULL_GAME, players: [GameTestHelper.mockHostPlayer, GameTestHelper.mockPlayer] };
            addGameToService(game);
            playerService.getPlayerAndGameFromSocketId.mockReturnValue({ gameId: game.id, playerId: GameTestHelper.mockPlayer.id });

            await service.removePlayerFromGame(game.id, GameTestHelper.mockPlayer.id, 'player-socket-id');

            expect(playerService.unregisterPlayerSocket).toHaveBeenCalledWith(game.id, GameTestHelper.mockPlayer.id);
            expect(socketEmitService.emitPlayerDisconnected).toHaveBeenCalledWith(game.id);
        });

        it('should allow host to remove another player', async () => {
            const game = { ...MOCK_FULL_GAME, players: [GameTestHelper.mockHostPlayer, GameTestHelper.mockPlayer] };
            addGameToService(game);
            playerService.getPlayerAndGameFromSocketId.mockReturnValue({ gameId: game.id, playerId: GameTestHelper.mockHostPlayer.id });

            await service.removePlayerFromGame(game.id, GameTestHelper.mockPlayer.id, 'host-socket-id');

            expect(playerService.unregisterPlayerSocket).toHaveBeenCalledWith(game.id, GameTestHelper.mockPlayer.id);
            expect(socketEmitService.emitPlayerDisconnected).toHaveBeenCalledWith(game.id);
        });
    });

    describe('handlePlayerKick', () => {
        let eventEmitter: jest.Mocked<EventEmitter2>;

        beforeEach(() => {
            eventEmitter = service['eventEmitter'] as jest.Mocked<EventEmitter2>;
            (service['eventEmitter'] as jest.Mocked<EventEmitter2>).emitAsync = jest.fn().mockResolvedValue([]);
            jest.clearAllMocks();
        });

        it('should emit signals exactly once when player is kicked', async () => {
            const game = { ...MOCK_FULL_GAME, players: [GameTestHelper.mockHostPlayer, GameTestHelper.mockPlayer] };
            addGameToService(game);

            playerService.getSocketIdFromPlayerId.mockReturnValue('kicked-socket-id');
            playerService.kickPlayer = jest.fn().mockResolvedValue(GameTestHelper.mockPlayer);

            await service.handlePlayerKick({
                gameId: game.id,
                requesterSocketId: 'requester-socket',
                kickedPlayerId: GameTestHelper.mockPlayer.id,
            });

            expect(service.updateGameState).toHaveBeenCalledTimes(1);
            expect(socketEmitService.emitUpdateGame).toHaveBeenCalledTimes(1);
            expect(socketEmitService.emitLobbyNotification).toHaveBeenCalledTimes(1);
            expect(eventEmitter.emitAsync).toHaveBeenCalledTimes(1);
        });

        it('should emit a lobby notification to remaining players when a player is kicked', async () => {
            const game = { ...MOCK_FULL_GAME, players: [GameTestHelper.mockHostPlayer, GameTestHelper.mockPlayer] };
            addGameToService(game);

            playerService.getSocketIdFromPlayerId.mockReturnValue('kicked-socket-id');
            playerService.kickPlayer = jest.fn().mockResolvedValue(GameTestHelper.mockPlayer);

            await service.handlePlayerKick({
                gameId: game.id,
                requesterSocketId: 'requester-socket',
                kickedPlayerId: GameTestHelper.mockPlayer.id,
            });

            expect(socketEmitService.emitLobbyNotification).toHaveBeenCalledWith(
                game.id,
                {
                    message: buildPlayerKickedLobbyMessage(GameTestHelper.mockPlayer.name),
                },
                'kicked-socket-id',
            );
        });

        it('should emit AvatarReleased event with correct payload', async () => {
            const game = { ...MOCK_FULL_GAME, players: [GameTestHelper.mockHostPlayer, GameTestHelper.mockPlayer] };
            addGameToService(game);

            playerService.getSocketIdFromPlayerId.mockReturnValue('kicked-socket-id');
            playerService.kickPlayer = jest.fn().mockResolvedValue(GameTestHelper.mockPlayer);

            await service.handlePlayerKick({
                gameId: game.id,
                requesterSocketId: 'requester-socket',
                kickedPlayerId: GameTestHelper.mockPlayer.id,
            });

            expect(eventEmitter.emitAsync).toHaveBeenCalledWith(DomainEvents.AvatarReleased, {
                gameId: game.id,
                avatarIndex: GameTestHelper.mockPlayer.avatarIndex,
            });
        });

        it('should call kickPlayer with correct parameters', async () => {
            const game = { ...MOCK_FULL_GAME, players: [GameTestHelper.mockHostPlayer, GameTestHelper.mockPlayer] };
            addGameToService(game);

            playerService.getSocketIdFromPlayerId.mockReturnValue('kicked-socket-id');
            playerService.kickPlayer = jest.fn().mockResolvedValue(GameTestHelper.mockPlayer);

            await service.handlePlayerKick({
                gameId: game.id,
                requesterSocketId: 'requester-socket',
                kickedPlayerId: GameTestHelper.mockPlayer.id,
            });

            expect(playerService.kickPlayer).toHaveBeenCalledTimes(1);
            expect(playerService.kickPlayer).toHaveBeenCalledWith(
                expect.arrayContaining([
                    expect.objectContaining({ id: GameTestHelper.mockHostPlayer.id }),
                    expect.objectContaining({ id: GameTestHelper.mockPlayer.id }),
                ]),
                'requester-socket',
                GameTestHelper.mockPlayer.id,
            );
        });

        it('should not emit signals when kick fails', async () => {
            const game = { ...MOCK_FULL_GAME, players: [GameTestHelper.mockHostPlayer, GameTestHelper.mockPlayer] };
            addGameToService(game);

            playerService.getSocketIdFromPlayerId.mockReturnValue('kicked-socket-id');
            playerService.kickPlayer = jest.fn().mockRejectedValue({ error: 'kick failed' });

            await expect(
                service.handlePlayerKick({
                    gameId: game.id,
                    requesterSocketId: 'requester-socket',
                    kickedPlayerId: GameTestHelper.mockPlayer.id,
                }),
            ).rejects.toEqual({ error: 'kick failed' });

            expect(socketEmitService.emitAvailableGamesUpdate).not.toHaveBeenCalled();
            expect(socketEmitService.emitUpdateGame).not.toHaveBeenCalled();
            expect(socketEmitService.emitLobbyNotification).not.toHaveBeenCalled();
            expect(eventEmitter.emitAsync).not.toHaveBeenCalled();
        });
    });
});
