/**
 * TESTING STRATEGY (SPRINT 2)
 * Verifies GameStoreService logic in isolation: game creation and retrieval, adding/removing
 * players (including started-game and full-game guards, name-uniqueness resolution, and
 * avatar-slot tracking), socket-disconnect handling for both host and non-host players,
 * game-state updates, and the turn-order helper utility.
 * GameMapService is mocked to avoid filesystem or database access when resolving game maps.
 * PlayerService is mocked to isolate player creation, name resolution, kick logic, and socket
 * management from the store.
 * EventEmitter2 is mocked to capture internal domain-event emissions without triggering
 * downstream listeners.
 * SocketEmitService is mocked to suppress real WebSocket broadcasts and assert exact call
 * signatures.
 *
 * CORE GUARD SCENARIOS:
 * - Game full: a join attempt at max capacity must reject before player creation so no orphaned
 *   player object is created.
 * - Game already started: a join attempt must reject immediately so the caller can offer retry
 *   or home navigation.
 * - Unauthorised removal: a non-host player targeting a different player must be rejected
 *   without mutating game state.
 * - Validation failure on update: invalid DTO values must be rejected before any state mutation.
 * - Non-existent game: every operation that looks up a game by ID must reject with NotFound so
 *   callers can handle a game deleted between requests.
 *
 * AI USAGE DECLARATION:
 * - Header comments
 * - Tests
 */

/* eslint-disable max-lines -- Exhaustive testing suite.*/
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Test, TestingModule } from '@nestjs/testing';
import * as classTransformer from 'class-transformer';
import { isUUID } from 'class-validator';

import { UNAUTHORIZED_REQUEST_MESSAGE } from '@app/constants/error.constants';
import {
    buildPlayerKickedLobbyMessage,
    GAME_CLOSED_MESSAGE,
    GAME_IS_FULL_MESSAGE,
    GAME_IS_STARTED_MESSAGE,
    GAME_NOT_FOUND_MESSAGE,
    GAME_REQUIRES_MINIMUM_PLAYERS_MESSAGE,
    LAST_PLAYER_STANDING_MESSAGE,
} from '@app/constants/game-store.errors.constants';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { GameTestHelper } from '@app/game.test-helper';
import { GameMapDto } from '@app/model/dto/game-map/game-map.dto';
import { GameMapPreviewResponseDto } from '@app/model/dto/game-map/preview-game-map.dto';
import { GameInfoDto } from '@app/model/dto/game/game-info.dto';
import { GameDto } from '@app/model/dto/game/game.dto';
import { UpdateGameDto } from '@app/model/dto/game/update-game.dto';
import { PlayerDto } from '@app/model/dto/player/player.dto';
import { FullGame } from '@app/model/schema/full-game.interface';
import { GameMapService } from '@app/services/game-map/game-map.service';
import { GameCtfService } from '@app/services/game/ctf/game-ctf.service';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { updateTurnOrder } from '@app/services/game/store/helpers/game-store-state.helper';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { MAP_SIZES_INFOS } from '@common/constants';
import { ErrorType } from '@common/enum/error-type.enum';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { GameMapTestHelper } from '@common/game-map.test-helper';
import { Game } from '@common/interface/game.interface';

// ── Spec-only constants ──────────────────────────────────────────────────────
const MOCK_NON_EXISTENT_ID = 'non-existent';
const MOCK_SOCKET_ID = 'test-socket-id';
const MOCK_UNKNOWN_SOCKET_ID = 'unknown-socket-id';
const MOCK_BAD_SOCKET_ID = 'bad-socket-id';
const MOCK_PLAYER_SOCKET_ID = 'player-socket-id';
const MOCK_HOST_SOCKET_ID = 'host-socket-id';
const MOCK_LEAVING_SOCKET_ID = 'leaving-socket-id';
const MOCK_LAST_PLAYER_SOCKET_ID = 'last-player-socket';
const MOCK_KICKED_SOCKET_ID = 'kicked-socket-id';
const MOCK_REQUESTER_SOCKET_ID = 'requester-socket';
const MOCK_GAME_ID_1 = 'game-1';
const MOCK_GAME_ID_2 = 'another-game-id';
const MOCK_STARTED_GAME_ID = 'started-game-id';
const MOCK_PLAIN_INFO_GAME_ID = 'plain-info-game-id';
const MOCK_MODIFIED_MAP_ID = 'modified-map-id';
const MOCK_NEW_PLAYER_ID = 'new-player-id';
const MOCK_RESOLVED_NAME = 'ResolvedName';
const PREVIEW_IMAGE_PLACEHOLDER = '';
const INVALID_PLAYER_INDEX = -1;
const TURN_ORDER_RANDOMIZATION_ITERATIONS = 20;
const MIN_DISTINCT_TURN_ORDER_PERMUTATIONS = 2;
const SAME_SPEED_VALUE = 5;
const SLOWER_SPEED_VALUE = 4;

describe('GameStoreService', () => {
    const gameToFullGame = (game: Game): FullGame => ({
        ...game,
        previewImage: PREVIEW_IMAGE_PLACEHOLDER,
        selectedAvatars: new Set(),
    });

    const MOCK_FULL_GAME: FullGame = gameToFullGame(GameTestHelper.mockGame);

    let service: GameStoreService;
    let gameMapService: jest.Mocked<GameMapService>;
    let playerService: jest.Mocked<PlayerService>;
    let socketEmitService: jest.Mocked<SocketEmitService>;
    let eventEmitter: jest.Mocked<EventEmitter2>;
    let plainToInstanceSpy: jest.SpyInstance;

    const getGamesFromService = (): FullGame[] => Array.from(service['games'].values());
    const getGameFromService = (gameId: string): FullGame | null => service['games'].get(gameId) ?? null;
    const addGameToService = (game: FullGame): void => {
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
                {
                    provide: GameCtfService,
                    useValue: {
                        dropFlag: jest.fn(),
                    },
                },
            ],
        }).compile();

        service = module.get<GameStoreService>(GameStoreService);
        gameMapService = module.get(GameMapService) as jest.Mocked<GameMapService>;
        playerService = module.get(PlayerService) as jest.Mocked<PlayerService>;
        socketEmitService = module.get(SocketEmitService) as jest.Mocked<SocketEmitService>;
        eventEmitter = module.get(EventEmitter2) as jest.Mocked<EventEmitter2>;

        // Spy without overriding the implementation so that toDto/toDtos/validateDto
        // continue to call through to the real class-transformer. restoreAllMocks()
        // in afterEach will undo this spy, keeping each test's slate clean.
        plainToInstanceSpy = jest.spyOn(classTransformer, 'plainToInstance');
    });

    // jest.restoreAllMocks() is used instead of jest.resetAllMocks() because
    // plainToInstanceSpy must call through to the real class-transformer
    // implementation. resetAllMocks() would replace the spy with a no-op returning
    // undefined, breaking toDto/toDtos/validateDto in every subsequent test.
    // All jest.fn() provider mocks are recreated from scratch inside
    // Test.createTestingModule each beforeEach, so resetting them manually is
    // unnecessary — restoreAllMocks() is sufficient to prevent cross-test leakage.
    afterEach(() => jest.restoreAllMocks());

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    // ── generateGameId ─────────────────────────────────────────────────────────
    describe('generateGameId', () => {
        it('generates a valid UUID', () => {
            expect(isUUID(service['generateGameId']())).toBe(true);
        });
    });

    // ── getFullGame ────────────────────────────────────────────────────────────
    describe('getFullGame', () => {
        it('rejects with NotFound for a non-existent game', async () => {
            await expect(service['getFullGame'](MOCK_NON_EXISTENT_ID)).rejects.toEqual({
                type: ErrorType.NotFound,
                message: GAME_NOT_FOUND_MESSAGE,
            });
        });

        it('returns the game for a valid game ID', async () => {
            const game = gameToFullGame(GameTestHelper.mockGame);
            addGameToService(game);

            const result = await service['getFullGame'](game.id);

            expect(result).not.toBeNull();
            expect(result.id).toBe(game.id);
        });
    });

    // ── updateTurnOrder ────────────────────────────────────────────────────────
    describe('updateTurnOrder', () => {
        const players = [
            { ...GameTestHelper.mockPlayer, id: 'player-1', specs: { ...GameTestHelper.mockPlayer.specs, speed: 5 } },
            { ...GameTestHelper.mockPlayer, id: 'player-2', specs: { ...GameTestHelper.mockPlayer.specs, speed: 3 } },
            { ...GameTestHelper.mockPlayer, id: 'player-3', specs: { ...GameTestHelper.mockPlayer.specs, speed: 7 } },
        ];

        let game: FullGame;

        beforeEach(() => {
            game = gameToFullGame(GameTestHelper.mockGame);
            game.players = players;
        });

        it('produces a turn order containing every player exactly once', () => {
            updateTurnOrder(game);

            expect(game.turnOrder).toHaveLength(game.players.length);
            expect(game.turnOrder).toEqual(expect.arrayContaining(players.map((p) => p.id)));
        });

        it('orders players from fastest to slowest speed', () => {
            updateTurnOrder(game);

            const expectedOrder = [...game.players].sort((a, b) => b.specs.speed - a.specs.speed).map((p) => p.id);
            expect(game.turnOrder).toEqual(expectedOrder);
        });

        it('randomises positions among players sharing the same speed while keeping the slowest player last', () => {
            const sameSpeedPlayers = [
                { ...GameTestHelper.mockPlayer, id: 'player-1', specs: { ...GameTestHelper.mockPlayer.specs, speed: SAME_SPEED_VALUE } },
                { ...GameTestHelper.mockPlayer, id: 'player-2', specs: { ...GameTestHelper.mockPlayer.specs, speed: SAME_SPEED_VALUE } },
                { ...GameTestHelper.mockPlayer, id: 'player-3', specs: { ...GameTestHelper.mockPlayer.specs, speed: SLOWER_SPEED_VALUE } },
            ];
            const turnOrders = new Set<string>();

            for (let i = 0; i < TURN_ORDER_RANDOMIZATION_ITERATIONS; i++) {
                game.players = sameSpeedPlayers;
                updateTurnOrder(game);
                turnOrders.add(game.turnOrder.join(','));
                expect(game.turnOrder).toHaveLength(game.players.length);
            }

            expect(turnOrders.size).toBe(MIN_DISTINCT_TURN_ORDER_PERMUTATIONS);
            expect(game.turnOrder.at(-1)).toBe('player-3');
        });
    });

    // ── createGame ─────────────────────────────────────────────────────────────
    describe('createGame', () => {
        beforeEach(() => {
            gameMapService.getGameMap.mockResolvedValue(GameMapTestHelper.mockGameMap as GameMapDto);
            gameMapService.getGameMapPreviewImage.mockResolvedValue({
                id: PREVIEW_IMAGE_PLACEHOLDER,
                previewImage: PREVIEW_IMAGE_PLACEHOLDER,
            } as GameMapPreviewResponseDto);
            playerService.createPlayer.mockResolvedValue({ ...GameTestHelper.mockPlayer, isHost: true } as PlayerDto);
        });

        const createTestGame = async () => {
            const { gameId } = await service.createGame(GameTestHelper.mockPlayerInfo, GameMapTestHelper.mockGameMap.id);
            return { gameId, game: getGameFromService(gameId) };
        };

        it('creates a new game and returns a valid gameId and host player', async () => {
            const { gameId, player } = await service.createGame(GameTestHelper.mockPlayerInfo, GameMapTestHelper.mockGameMap.id);

            expect(gameId).toBeDefined();
            expect(player).toBeDefined();
            expect(player.isHost).toBe(true);
            expect(gameMapService.getGameMap).toHaveBeenCalledWith(GameMapTestHelper.mockGameMap.id);
            expect(playerService.createPlayer).toHaveBeenCalledWith(GameTestHelper.mockPlayerInfo, true);
            expect(getGamesFromService()).toHaveLength(1);
        });

        it('calls emitUpdateGame exactly once after creation', async () => {
            await service.createGame(GameTestHelper.mockPlayerInfo, GameMapTestHelper.mockGameMap.id);

            expect(socketEmitService.emitUpdateGame).toHaveBeenCalledTimes(1);
        });

        it.each([
            { property: 'isStarted' as const, expectedValue: false },
            { property: 'debugMode' as const, expectedValue: false },
            { property: 'currentPlayerIndex' as const, expectedValue: 0 },
        ])('initialises $property to $expectedValue', async ({ property, expectedValue }) => {
            const { game } = await createTestGame();
            expect(game[property]).toBe(expectedValue);
        });

        it('initialises turnOrder to an empty array', async () => {
            const { game } = await createTestGame();
            expect(game.turnOrder).toEqual([]);
        });

        it('sets maxPlayers and minPlayers from the map-size configuration', async () => {
            const { game } = await createTestGame();
            const mapSize = GameMapTestHelper.mockGameMap.mapSize as keyof typeof MAP_SIZES_INFOS;

            expect(game.maxPlayers).toBe(MAP_SIZES_INFOS[mapSize].maxPlayers);
            expect(game.minPlayers).toBe(MAP_SIZES_INFOS[mapSize].minPlayers);
        });

        it('creates the game with exactly one player who is the host', async () => {
            const { game } = await createTestGame();

            expect(game.players).toHaveLength(1);
            expect(game.players[0].isHost).toBe(true);
        });

        it('does not create two games with the same ID', async () => {
            const res1 = await service.createGame(GameTestHelper.mockPlayerInfo, GameMapTestHelper.mockGameMap.id);
            const res2 = await service.createGame(GameTestHelper.mockPlayerInfo, GameMapTestHelper.mockGameMap.id);

            expect(res1.gameId).not.toBe(res2.gameId);
        });

        it('rejects with NotFound and stores no game when the game map is not found', async () => {
            gameMapService.getGameMap.mockResolvedValue(null);

            await expect(service.createGame(GameTestHelper.mockPlayerInfo, MOCK_NON_EXISTENT_ID)).rejects.toEqual({
                type: ErrorType.NotFound,
                message: expect.any(String),
            });
            expect(getGamesFromService()).toHaveLength(0);
        });
    });

    // ── deleteGame ─────────────────────────────────────────────────────────────
    describe('deleteGame', () => {
        it('removes the game from the store', async () => {
            addGameToService(MOCK_FULL_GAME);

            await service.deleteGame(MOCK_FULL_GAME.id);

            expect(getGameFromService(MOCK_FULL_GAME.id)).toBeNull();
        });

        it('notifies the lobby and unregisters each player socket before deleting the game', async () => {
            addGameToService(MOCK_FULL_GAME);

            await service.deleteGame(MOCK_FULL_GAME.id);

            expect(socketEmitService.emitClosedGameRoomToLobby).toHaveBeenCalledTimes(1);
            expect(socketEmitService.emitClosedGameRoomToLobby).toHaveBeenCalledWith(MOCK_FULL_GAME.id, { reason: GAME_CLOSED_MESSAGE });
            for (const player of MOCK_FULL_GAME.players) {
                expect(playerService.unregisterPlayerSocket).toHaveBeenCalledWith(MOCK_FULL_GAME.id, player.id);
            }
        });

        it('emits an available-games update exactly once after deletion', async () => {
            addGameToService(MOCK_FULL_GAME);

            await service.deleteGame(MOCK_FULL_GAME.id);

            expect(socketEmitService.emitAvailableGamesUpdate).toHaveBeenCalledTimes(1);
        });

        it('rejects with NotFound when trying to delete a non-existent game', async () => {
            await expect(service.deleteGame(MOCK_NON_EXISTENT_ID)).rejects.toEqual({
                type: ErrorType.NotFound,
                message: GAME_NOT_FOUND_MESSAGE,
            });
        });

        it('does not emit any signal when deletion fails', async () => {
            await expect(service.deleteGame(MOCK_NON_EXISTENT_ID)).rejects.toBeDefined();

            expect(socketEmitService.emitAvailableGamesUpdate).toHaveBeenCalledTimes(0);
        });
    });

    // ── getAllGames ────────────────────────────────────────────────────────────
    describe('getAllGames', () => {
        it('returns an empty array when no games exist', async () => {
            const games = await service.getAllGames();

            expect(games).toEqual([]);
        });

        it('returns only games that are not started', async () => {
            const game1 = gameToFullGame(GameTestHelper.mockGameWithId(MOCK_GAME_ID_1) as Game);
            const game2 = gameToFullGame(GameTestHelper.mockGameWithId(MOCK_GAME_ID_2) as Game);
            const game3 = { ...gameToFullGame(GameTestHelper.mockGameWithId(MOCK_STARTED_GAME_ID) as Game), isStarted: true };
            addGameToService(game1);
            addGameToService(game2);
            addGameToService(game3);

            const games = await service.getAllGames();

            expect(games).toHaveLength(2);
            expect(games[0].id).toBe(game1.id);
            expect(games[1].id).toBe(game2.id);
        });

        it('passes available games through the GameInfoDto mapper', async () => {
            addGameToService(MOCK_FULL_GAME);

            const games = await service.getAllGames();

            expect(plainToInstanceSpy).toHaveBeenCalledWith(GameInfoDto, getGamesFromService(), { excludeExtraneousValues: true });
            expect(games[0]).toBeInstanceOf(GameInfoDto);
        });
    });

    // ── getGame ────────────────────────────────────────────────────────────────
    describe('getGame', () => {
        it('rejects with NotFound for a non-existent game', async () => {
            await expect(service.getGame(MOCK_NON_EXISTENT_ID)).rejects.toEqual({
                type: ErrorType.NotFound,
                message: GAME_NOT_FOUND_MESSAGE,
            });
        });

        it('returns the game for a valid game ID', async () => {
            addGameToService(MOCK_FULL_GAME);

            const result = await service.getGame(MOCK_FULL_GAME.id);

            expect(result).not.toBeNull();
            expect(result.id).toBe(MOCK_FULL_GAME.id);
        });

        it('returns a plain GameDto instance without extra methods', async () => {
            addGameToService(MOCK_FULL_GAME);

            const result = await service.getGame(MOCK_FULL_GAME.id);

            expect(plainToInstanceSpy).toHaveBeenCalledWith(GameDto, MOCK_FULL_GAME, { excludeExtraneousValues: true });
            expect(result).toBeInstanceOf(GameDto);
        });
    });

    // ── getGameInfo ────────────────────────────────────────────────────────────
    describe('getGameInfo', () => {
        it('rejects with NotFound for a non-existent game', async () => {
            await expect(service.getGameInfo(MOCK_NON_EXISTENT_ID)).rejects.toEqual({
                type: ErrorType.NotFound,
                message: GAME_NOT_FOUND_MESSAGE,
            });
        });

        it('returns the game info with matching id, players, and map for a valid game', async () => {
            addGameToService(MOCK_FULL_GAME);

            const gameInfo = await service.getGameInfo(MOCK_FULL_GAME.id);

            expect(gameInfo).not.toBeNull();
            expect(gameInfo.id).toBe(MOCK_FULL_GAME.id);
            expect(gameInfo.players).toHaveLength(MOCK_FULL_GAME.players.length);
            expect(gameInfo.gameMap.id).toBe(MOCK_FULL_GAME.gameMap.id);
        });

        it('returns a plain GameInfoDto instance without extra methods', async () => {
            addGameToService(gameToFullGame(GameTestHelper.mockGameWithId(MOCK_PLAIN_INFO_GAME_ID) as Game));

            const gameInfo = await service.getGameInfo(MOCK_PLAIN_INFO_GAME_ID);

            const lastCall = plainToInstanceSpy.mock.calls[plainToInstanceSpy.mock.calls.length - 1];
            expect(lastCall).toEqual([GameInfoDto, expect.any(Object), { excludeExtraneousValues: true }]);
            expect(gameInfo).toBeInstanceOf(GameInfoDto);
        });
    });

    // ── getGamePreviewImage ────────────────────────────────────────────────────
    describe('getGamePreviewImage', () => {
        it('rejects with NotFound for a non-existent game', async () => {
            await expect(service.getGamePreviewImage(MOCK_NON_EXISTENT_ID)).rejects.toEqual({
                type: ErrorType.NotFound,
                message: GAME_NOT_FOUND_MESSAGE,
            });
        });

        it('returns the stored preview image for a valid game', async () => {
            addGameToService(MOCK_FULL_GAME);

            const previewImage = await service.getGamePreviewImage(MOCK_FULL_GAME.id);

            expect(previewImage).toBe(MOCK_FULL_GAME.previewImage);
        });
    });

    // ── updateGameState ────────────────────────────────────────────────────────
    describe('updateGameState', () => {
        it('calls emitUpdateGame with the updated game payload', () => {
            addGameToService(MOCK_FULL_GAME);

            service.updateGameState(MOCK_FULL_GAME.id, MOCK_FULL_GAME);

            expect(socketEmitService.emitUpdateGame).toHaveBeenCalledWith({ game: MOCK_FULL_GAME });
        });

        it('emits emitUpdateGame and emitAvailableGamesUpdate exactly once each when state changes', () => {
            addGameToService(MOCK_FULL_GAME);
            const updatedGame: FullGame = { ...MOCK_FULL_GAME, isStarted: true };

            service.updateGameState(MOCK_FULL_GAME.id, updatedGame);

            expect(socketEmitService.emitUpdateGame).toHaveBeenCalledTimes(1);
            expect(socketEmitService.emitAvailableGamesUpdate).toHaveBeenCalledTimes(1);
        });

        it('emits emitUpdateGame before emitAvailableGamesUpdate when state changes', () => {
            addGameToService(MOCK_FULL_GAME);
            const updatedGame: FullGame = { ...MOCK_FULL_GAME, isStarted: true };

            service.updateGameState(MOCK_FULL_GAME.id, updatedGame);

            const updateOrder = socketEmitService.emitUpdateGame.mock.invocationCallOrder[0];
            const availableOrder = socketEmitService.emitAvailableGamesUpdate.mock.invocationCallOrder[0];
            expect(updateOrder).toBeLessThan(availableOrder);
        });

        it('does not call emitAvailableGamesUpdate when neither isStarted nor player count changes', () => {
            addGameToService(MOCK_FULL_GAME);
            const identicalGame: FullGame = { ...MOCK_FULL_GAME };

            service.updateGameState(MOCK_FULL_GAME.id, identicalGame);

            expect(socketEmitService.emitUpdateGame).toHaveBeenCalledTimes(1);
            expect(socketEmitService.emitAvailableGamesUpdate).toHaveBeenCalledTimes(0);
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

    // ── updateGame ─────────────────────────────────────────────────────────────
    describe('updateGame', () => {
        it('applies the provided fields to the stored game', async () => {
            addGameToService(MOCK_FULL_GAME);

            await service.updateGame({ id: MOCK_FULL_GAME.id, isStarted: true, debugMode: true } as UpdateGameDto);

            const updatedGame = getGameFromService(MOCK_FULL_GAME.id);
            expect(updatedGame.isStarted).toBe(true);
            expect(updatedGame.debugMode).toBe(true);
        });

        it('emits emitUpdateGame and emitAvailableGamesUpdate exactly once on success', async () => {
            addGameToService(MOCK_FULL_GAME);

            await service.updateGame({ id: MOCK_FULL_GAME.id, isStarted: true } as UpdateGameDto);

            expect(socketEmitService.emitAvailableGamesUpdate).toHaveBeenCalledTimes(1);
            expect(socketEmitService.emitUpdateGame).toHaveBeenCalledTimes(1);
        });

        it('does not emit any signal when the game does not exist', async () => {
            await expect(service.updateGame({ id: MOCK_FULL_GAME.id, isStarted: true } as UpdateGameDto)).rejects.toBeDefined();

            expect(socketEmitService.emitAvailableGamesUpdate).toHaveBeenCalledTimes(0);
            expect(socketEmitService.emitUpdateGame).toHaveBeenCalledTimes(0);
        });

        it('rejects with NotFound when the game does not exist', async () => {
            await expect(service.updateGame({ id: MOCK_FULL_GAME.id, isStarted: true } as UpdateGameDto)).rejects.toEqual({
                type: ErrorType.NotFound,
                message: GAME_NOT_FOUND_MESSAGE,
            });
        });

        it('rejects with Validation and does not mutate state when the DTO is invalid', async () => {
            addGameToService(MOCK_FULL_GAME);
            const invalidDto: Partial<UpdateGameDto> = { id: MOCK_FULL_GAME.id, players: [], currentPlayerIndex: INVALID_PLAYER_INDEX };

            await expect(service.updateGame(invalidDto as UpdateGameDto)).rejects.toEqual({
                type: ErrorType.Validation,
                messages: expect.any(Array),
            });
            expect(getGameFromService(MOCK_FULL_GAME.id).currentPlayerIndex).toBe(MOCK_FULL_GAME.currentPlayerIndex);
        });

        it('rejects with Conflict when starting a game that has fewer than two players', async () => {
            addGameToService({ ...MOCK_FULL_GAME, players: [GameTestHelper.mockHostPlayer] });

            await expect(service.updateGame({ id: MOCK_FULL_GAME.id, isStarted: true } as UpdateGameDto)).rejects.toEqual({
                type: ErrorType.Conflict,
                message: GAME_REQUIRES_MINIMUM_PLAYERS_MESSAGE,
            });
        });

        it('does not overwrite fields omitted from the partial update', async () => {
            addGameToService(MOCK_FULL_GAME);

            await service.updateGame({ id: MOCK_FULL_GAME.id, isStarted: true } as UpdateGameDto);

            expect(getGameFromService(MOCK_FULL_GAME.id).debugMode).toBe(MOCK_FULL_GAME.debugMode);
        });

        it('does not apply game-map modifications from the update DTO', async () => {
            addGameToService(MOCK_FULL_GAME);
            const modifiedMap: GameMapDto = {
                ...MOCK_FULL_GAME.gameMap,
                id: MOCK_MODIFIED_MAP_ID,
                mapSize: MOCK_FULL_GAME.gameMap.mapSize as MapSize,
                gameType: MOCK_FULL_GAME.gameMap.gameType as GameType,
            };

            await service.updateGame({ id: MOCK_FULL_GAME.id, gameMap: modifiedMap } as UpdateGameDto);

            expect(getGameFromService(MOCK_FULL_GAME.id).gameMap.id).toBe(MOCK_FULL_GAME.gameMap.id);
        });
    });

    // ── addPlayerToGame ────────────────────────────────────────────────────────
    describe('addPlayerToGame', () => {
        let game: FullGame;
        let createdPlayer: PlayerDto;

        beforeEach(() => {
            game = { ...MOCK_FULL_GAME, players: [...MOCK_FULL_GAME.players] };
            addGameToService(game);

            createdPlayer = {
                ...GameTestHelper.mockPlayer,
                id: MOCK_NEW_PLAYER_ID,
                name: GameTestHelper.mockPlayerInfo.name,
            } as PlayerDto;

            playerService.createPlayer.mockResolvedValue(createdPlayer);
            playerService.canInsertPlayer.mockResolvedValue(null);
            playerService.resolveUniqueName.mockImplementation((name: string) => name);
        });

        it('appends the new player to the game players array', async () => {
            const initialLength = game.players.length;

            await service.addPlayerToGame(GameTestHelper.mockPlayerInfo, game.id);

            const updatedGame = getGameFromService(game.id);
            expect(updatedGame.players).toHaveLength(initialLength + 1);
            expect(updatedGame.players[updatedGame.players.length - 1].id).toBe(createdPlayer.id);
        });

        it('registers the player avatar index in selectedAvatars', async () => {
            await service.addPlayerToGame(GameTestHelper.mockPlayerInfo, game.id);

            expect(getGameFromService(game.id).selectedAvatars.has(createdPlayer.avatarIndex)).toBe(true);
        });

        it('calls resolveUniqueName with the original name and existing players', async () => {
            playerService.resolveUniqueName.mockReturnValue(MOCK_RESOLVED_NAME);

            await service.addPlayerToGame(GameTestHelper.mockPlayerInfo, game.id);

            expect(playerService.createPlayer).toHaveBeenCalledWith(expect.objectContaining({ name: GameTestHelper.mockPlayerInfo.name }), false);
            expect(playerService.resolveUniqueName).toHaveBeenCalledWith(GameTestHelper.mockPlayerInfo.name, game.players);
        });

        it('returns a player whose name is the value resolved by resolveUniqueName', async () => {
            playerService.resolveUniqueName.mockReturnValue(MOCK_RESOLVED_NAME);

            const result = await service.addPlayerToGame(GameTestHelper.mockPlayerInfo, game.id);

            expect(result.name).toBe(MOCK_RESOLVED_NAME);
        });

        it('emits emitPlayerJoined, emitUpdateGame, and emitAvatarTaken exactly once each', async () => {
            await service.addPlayerToGame(GameTestHelper.mockPlayerInfo, game.id);

            expect(socketEmitService.emitPlayerJoined).toHaveBeenCalledTimes(1);
            expect(socketEmitService.emitUpdateGame).toHaveBeenCalledTimes(1);
            expect(socketEmitService.emitAvatarTaken).toHaveBeenCalledTimes(1);
        });

        it('emits emitPlayerJoined with the game ID and new player', async () => {
            await service.addPlayerToGame(GameTestHelper.mockPlayerInfo, game.id);

            expect(socketEmitService.emitPlayerJoined).toHaveBeenCalledWith(game.id, { player: createdPlayer });
        });

        it('emits emitAvatarTaken with the game ID and the player avatar index', async () => {
            await service.addPlayerToGame(GameTestHelper.mockPlayerInfo, game.id);

            expect(socketEmitService.emitAvatarTaken).toHaveBeenCalledWith(game.id, { avatarIndex: createdPlayer.avatarIndex });
        });

        it('includes the new player in the updated turn order', async () => {
            await service.addPlayerToGame(GameTestHelper.mockPlayerInfo, game.id);

            const updatedGame = getGameFromService(game.id);
            expect(updatedGame.turnOrder).toHaveLength(updatedGame.players.length);
            expect(updatedGame.turnOrder).toEqual(
                expect.arrayContaining([GameTestHelper.mockHostPlayer.id, GameTestHelper.mockPlayer.id, MOCK_NEW_PLAYER_ID]),
            );
        });

        it('does not emit any signal when the game does not exist', async () => {
            await expect(service.addPlayerToGame(GameTestHelper.mockPlayerInfo, MOCK_NON_EXISTENT_ID)).rejects.toEqual({
                type: ErrorType.NotFound,
                message: GAME_NOT_FOUND_MESSAGE,
            });

            expect(socketEmitService.emitPlayerJoined).toHaveBeenCalledTimes(0);
            expect(socketEmitService.emitAvailableGamesUpdate).toHaveBeenCalledTimes(0);
            expect(socketEmitService.emitUpdateGame).toHaveBeenCalledTimes(0);
            expect(socketEmitService.emitAvatarTaken).toHaveBeenCalledTimes(0);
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
        ])('rejects with Conflict and emits no signals when $setup', async ({ editGame, expectedMessage }) => {
            editGame(game);

            await expect(service.addPlayerToGame(GameTestHelper.mockPlayerInfo, game.id)).rejects.toEqual({
                type: ErrorType.Conflict,
                message: expectedMessage,
            });

            expect(socketEmitService.emitPlayerJoined).toHaveBeenCalledTimes(0);
            expect(socketEmitService.emitAvailableGamesUpdate).toHaveBeenCalledTimes(0);
        });

        it.each([
            {
                scenario: 'player creation fails',
                mockSetup: () => {
                    playerService.createPlayer.mockRejectedValue({ error: 'creation error' });
                },
                expectedError: { error: 'creation error' },
            },
            {
                scenario: 'player cannot be inserted',
                mockSetup: () => {
                    playerService.canInsertPlayer.mockResolvedValue({ type: ErrorType.Validation, messages: ['validation error'] });
                },
                expectedError: { type: ErrorType.Validation, messages: ['validation error'] },
            },
        ])('rejects and emits no signals when $scenario', async ({ mockSetup, expectedError }) => {
            mockSetup();

            await expect(service.addPlayerToGame(GameTestHelper.mockPlayerInfo, game.id)).rejects.toEqual(expectedError);

            expect(socketEmitService.emitPlayerJoined).toHaveBeenCalledTimes(0);
            expect(socketEmitService.emitAvailableGamesUpdate).toHaveBeenCalledTimes(0);
        });
    });

    // ── handlePlayerSocketDisconnected ────────────────────────────────────────
    describe('handlePlayerSocketDisconnected', () => {
        it('removes only the stale socket when no player is registered for it', async () => {
            playerService.getPlayerAndGameFromSocketId.mockReturnValue(null);

            await service.handlePlayerSocketDisconnected({ socketId: MOCK_SOCKET_ID });

            expect(playerService.removePlayerSocket).toHaveBeenCalledTimes(1);
            expect(playerService.removePlayerSocket).toHaveBeenCalledWith(MOCK_SOCKET_ID);
        });

        it('does not emit a player-disconnected event for an unregistered socket', async () => {
            playerService.getPlayerAndGameFromSocketId.mockReturnValue(null);

            await service.handlePlayerSocketDisconnected({ socketId: MOCK_UNKNOWN_SOCKET_ID });

            expect(socketEmitService.emitPlayerDisconnected).toHaveBeenCalledTimes(0);
        });

        it('unregisters the host socket exactly once when the host of a non-started game disconnects', async () => {
            const game = { ...MOCK_FULL_GAME, players: [GameTestHelper.mockHostPlayer] };
            addGameToService(game);
            playerService.getPlayerAndGameFromSocketId.mockReturnValue({ gameId: game.id, playerId: GameTestHelper.mockHostPlayer.id });

            await service.handlePlayerSocketDisconnected({ socketId: MOCK_SOCKET_ID });

            expect(playerService.unregisterPlayerSocket).toHaveBeenCalledTimes(1);
            expect(playerService.unregisterPlayerSocket).toHaveBeenCalledWith(game.id, GameTestHelper.mockHostPlayer.id);
            expect(playerService.removePlayerSocket).toHaveBeenCalledTimes(0);
        });

        it('does not close the game room when the host disconnects from a started game', async () => {
            const game = {
                ...MOCK_FULL_GAME,
                isStarted: true,
                players: [
                    { ...GameTestHelper.mockHostPlayer, state: { ...GameTestHelper.mockHostPlayer.state } },
                    { ...GameTestHelper.mockPlayer, state: { ...GameTestHelper.mockPlayer.state } },
                ],
            };
            addGameToService(game);
            playerService.getPlayerAndGameFromSocketId.mockReturnValue({ gameId: game.id, playerId: GameTestHelper.mockHostPlayer.id });

            await service.handlePlayerSocketDisconnected({ socketId: MOCK_SOCKET_ID });

            expect(socketEmitService.emitClosedGameRoomToLobby).toHaveBeenCalledTimes(0);
            expect(playerService.removePlayerSocket).toHaveBeenCalledWith(MOCK_SOCKET_ID);
        });

        it('disables debug mode when the host disconnects from a started game with debug active', async () => {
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
            playerService.getPlayerAndGameFromSocketId.mockReturnValue({ gameId: game.id, playerId: GameTestHelper.mockHostPlayer.id });

            await service.handlePlayerSocketDisconnected({ socketId: MOCK_SOCKET_ID });

            expect(socketEmitService.emitDebugInfo).toHaveBeenCalledWith(game.id, { isDebugActive: false });
        });

        it('emits AvatarReleased with the correct avatar index when a non-host player disconnects', async () => {
            const nonHostPlayer = { ...GameTestHelper.mockPlayer, isHost: false, state: { ...GameTestHelper.mockPlayer.state } };
            const game = {
                ...MOCK_FULL_GAME,
                players: [GameTestHelper.mockHostPlayer, nonHostPlayer],
                turnOrder: [GameTestHelper.mockHostPlayer.id, nonHostPlayer.id],
            };
            addGameToService(game);
            playerService.getPlayerAndGameFromSocketId.mockReturnValue({ gameId: game.id, playerId: nonHostPlayer.id });

            await service.handlePlayerSocketDisconnected({ socketId: MOCK_LEAVING_SOCKET_ID });

            expect(eventEmitter.emitAsync).toHaveBeenCalledWith(DomainEvents.AvatarReleased, {
                gameId: game.id,
                avatarIndex: nonHostPlayer.avatarIndex,
            });
        });

        it('emits GiveUp with alreadyRemoved true and the correct wasCurrentPlayer flag on non-host disconnect', async () => {
            const nonHostPlayer = { ...GameTestHelper.mockPlayer, isHost: false, state: { ...GameTestHelper.mockPlayer.state } };
            const game = {
                ...MOCK_FULL_GAME,
                players: [GameTestHelper.mockHostPlayer, nonHostPlayer],
                turnOrder: [GameTestHelper.mockHostPlayer.id, nonHostPlayer.id],
                currentPlayerIndex: 1,
            };
            addGameToService(game);
            playerService.getPlayerAndGameFromSocketId.mockReturnValue({ gameId: game.id, playerId: nonHostPlayer.id });

            await service.handlePlayerSocketDisconnected({ socketId: MOCK_LEAVING_SOCKET_ID });

            expect(eventEmitter.emitAsync).toHaveBeenCalledWith(DomainEvents.GiveUp, {
                gameId: game.id,
                playerId: nonHostPlayer.id,
                alreadyRemoved: true,
                wasCurrentPlayer: true,
            });
        });

        it('closes the game and notifies the last remaining player when all others have left a started game', async () => {
            const lastPlayer = { ...GameTestHelper.mockHostPlayer, state: { ...GameTestHelper.mockHostPlayer.state } };
            const leavingPlayer = { ...GameTestHelper.mockPlayer, state: { ...GameTestHelper.mockPlayer.state } };
            const game = { ...MOCK_FULL_GAME, isStarted: true, players: [lastPlayer, leavingPlayer] };
            addGameToService(game);
            playerService.getPlayerAndGameFromSocketId.mockReturnValue({ gameId: game.id, playerId: leavingPlayer.id });
            playerService.getSocketIdFromPlayerId.mockReturnValue(MOCK_LAST_PLAYER_SOCKET_ID);

            await service.handlePlayerSocketDisconnected({ socketId: MOCK_LEAVING_SOCKET_ID });

            expect(socketEmitService.emitClosedGameRoom).toHaveBeenCalledWith(MOCK_LAST_PLAYER_SOCKET_ID, game.id, {
                reason: LAST_PLAYER_STANDING_MESSAGE,
            });
            expect(playerService.unregisterPlayerSocket).toHaveBeenCalledWith(game.id, lastPlayer.id);
        });
    });

    // ── removePlayerFromGame ──────────────────────────────────────────────────
    describe('removePlayerFromGame', () => {
        it('rejects with Forbidden when the requester socket is not associated with any game', async () => {
            const game = { ...MOCK_FULL_GAME, players: [GameTestHelper.mockHostPlayer, GameTestHelper.mockPlayer] };
            addGameToService(game);
            playerService.getPlayerAndGameFromSocketId.mockReturnValue(null);

            await expect(service.removePlayerFromGame(game.id, GameTestHelper.mockPlayer.id, MOCK_BAD_SOCKET_ID)).rejects.toEqual({
                type: ErrorType.Forbidden,
                message: UNAUTHORIZED_REQUEST_MESSAGE,
            });
        });

        it('rejects with Forbidden when a non-host player attempts to remove a different player', async () => {
            const game = { ...MOCK_FULL_GAME, players: [GameTestHelper.mockHostPlayer, GameTestHelper.mockPlayer] };
            addGameToService(game);
            playerService.getPlayerAndGameFromSocketId.mockReturnValue({ gameId: game.id, playerId: GameTestHelper.mockPlayer.id });

            await expect(service.removePlayerFromGame(game.id, GameTestHelper.mockHostPlayer.id, MOCK_PLAYER_SOCKET_ID)).rejects.toEqual({
                type: ErrorType.Forbidden,
                message: UNAUTHORIZED_REQUEST_MESSAGE,
            });
        });

        it('allows a player to remove themselves, unregisters their socket, and emits player-disconnected', async () => {
            const game = { ...MOCK_FULL_GAME, players: [GameTestHelper.mockHostPlayer, GameTestHelper.mockPlayer] };
            addGameToService(game);
            playerService.getPlayerAndGameFromSocketId.mockReturnValue({ gameId: game.id, playerId: GameTestHelper.mockPlayer.id });

            await service.removePlayerFromGame(game.id, GameTestHelper.mockPlayer.id, MOCK_PLAYER_SOCKET_ID);

            expect(playerService.unregisterPlayerSocket).toHaveBeenCalledTimes(1);
            expect(playerService.unregisterPlayerSocket).toHaveBeenCalledWith(game.id, GameTestHelper.mockPlayer.id);
            expect(socketEmitService.emitPlayerDisconnected).toHaveBeenCalledTimes(1);
            expect(socketEmitService.emitPlayerDisconnected).toHaveBeenCalledWith(game.id);
        });

        it('emits emitUpdateGame exactly once after a player self-removes', async () => {
            const game = { ...MOCK_FULL_GAME, players: [GameTestHelper.mockHostPlayer, GameTestHelper.mockPlayer] };
            addGameToService(game);
            playerService.getPlayerAndGameFromSocketId.mockReturnValue({ gameId: game.id, playerId: GameTestHelper.mockPlayer.id });

            await service.removePlayerFromGame(game.id, GameTestHelper.mockPlayer.id, MOCK_PLAYER_SOCKET_ID);

            expect(socketEmitService.emitUpdateGame).toHaveBeenCalledTimes(1);
        });

        it('allows the host to remove another player and unregisters that player socket', async () => {
            const game = { ...MOCK_FULL_GAME, players: [GameTestHelper.mockHostPlayer, GameTestHelper.mockPlayer] };
            addGameToService(game);
            playerService.getPlayerAndGameFromSocketId.mockReturnValue({ gameId: game.id, playerId: GameTestHelper.mockHostPlayer.id });

            await service.removePlayerFromGame(game.id, GameTestHelper.mockPlayer.id, MOCK_HOST_SOCKET_ID);

            expect(playerService.unregisterPlayerSocket).toHaveBeenCalledTimes(1);
            expect(playerService.unregisterPlayerSocket).toHaveBeenCalledWith(game.id, GameTestHelper.mockPlayer.id);
            expect(socketEmitService.emitPlayerDisconnected).toHaveBeenCalledTimes(1);
            expect(socketEmitService.emitPlayerDisconnected).toHaveBeenCalledWith(game.id);
        });
    });

    // ── handlePlayerKick ──────────────────────────────────────────────────────
    describe('handlePlayerKick', () => {
        beforeEach(() => {
            eventEmitter.emitAsync = jest.fn().mockResolvedValue([]);
        });

        it('emits each event exactly once when a player is kicked', async () => {
            const game = { ...MOCK_FULL_GAME, players: [GameTestHelper.mockHostPlayer, GameTestHelper.mockPlayer] };
            addGameToService(game);
            playerService.getSocketIdFromPlayerId.mockReturnValue(MOCK_KICKED_SOCKET_ID);
            playerService.kickPlayer.mockResolvedValue(GameTestHelper.mockPlayer as PlayerDto);

            await service.handlePlayerKick({
                gameId: game.id,
                requesterSocketId: MOCK_REQUESTER_SOCKET_ID,
                kickedPlayerId: GameTestHelper.mockPlayer.id,
            });

            expect(socketEmitService.emitUpdateGame).toHaveBeenCalledTimes(1);
            expect(socketEmitService.emitLobbyNotification).toHaveBeenCalledTimes(1);
            expect(eventEmitter.emitAsync).toHaveBeenCalledTimes(1);
        });

        it('sends a lobby notification with the kicked player name to the kicked socket', async () => {
            const game = { ...MOCK_FULL_GAME, players: [GameTestHelper.mockHostPlayer, GameTestHelper.mockPlayer] };
            addGameToService(game);
            playerService.getSocketIdFromPlayerId.mockReturnValue(MOCK_KICKED_SOCKET_ID);
            playerService.kickPlayer.mockResolvedValue(GameTestHelper.mockPlayer as PlayerDto);

            await service.handlePlayerKick({
                gameId: game.id,
                requesterSocketId: MOCK_REQUESTER_SOCKET_ID,
                kickedPlayerId: GameTestHelper.mockPlayer.id,
            });

            expect(socketEmitService.emitLobbyNotification).toHaveBeenCalledWith(
                game.id,
                { message: buildPlayerKickedLobbyMessage(GameTestHelper.mockPlayer.name) },
                MOCK_KICKED_SOCKET_ID,
            );
        });

        it('emits AvatarReleased with the kicked player avatar index', async () => {
            const game = { ...MOCK_FULL_GAME, players: [GameTestHelper.mockHostPlayer, GameTestHelper.mockPlayer] };
            addGameToService(game);
            playerService.getSocketIdFromPlayerId.mockReturnValue(MOCK_KICKED_SOCKET_ID);
            playerService.kickPlayer.mockResolvedValue(GameTestHelper.mockPlayer as PlayerDto);

            await service.handlePlayerKick({
                gameId: game.id,
                requesterSocketId: MOCK_REQUESTER_SOCKET_ID,
                kickedPlayerId: GameTestHelper.mockPlayer.id,
            });

            expect(eventEmitter.emitAsync).toHaveBeenCalledWith(DomainEvents.AvatarReleased, {
                gameId: game.id,
                avatarIndex: GameTestHelper.mockPlayer.avatarIndex,
            });
        });

        it('calls kickPlayer with the full players array, requester socket, and kicked player ID', async () => {
            const game = { ...MOCK_FULL_GAME, players: [GameTestHelper.mockHostPlayer, GameTestHelper.mockPlayer] };
            addGameToService(game);
            playerService.getSocketIdFromPlayerId.mockReturnValue(MOCK_KICKED_SOCKET_ID);
            playerService.kickPlayer.mockResolvedValue(GameTestHelper.mockPlayer as PlayerDto);

            await service.handlePlayerKick({
                gameId: game.id,
                requesterSocketId: MOCK_REQUESTER_SOCKET_ID,
                kickedPlayerId: GameTestHelper.mockPlayer.id,
            });

            expect(playerService.kickPlayer).toHaveBeenCalledTimes(1);
            expect(playerService.kickPlayer).toHaveBeenCalledWith(
                expect.arrayContaining([
                    expect.objectContaining({ id: GameTestHelper.mockHostPlayer.id }),
                    expect.objectContaining({ id: GameTestHelper.mockPlayer.id }),
                ]),
                MOCK_REQUESTER_SOCKET_ID,
                GameTestHelper.mockPlayer.id,
            );
        });

        it('does not emit any signal when kickPlayer rejects', async () => {
            const game = { ...MOCK_FULL_GAME, players: [GameTestHelper.mockHostPlayer, GameTestHelper.mockPlayer] };
            addGameToService(game);
            playerService.getSocketIdFromPlayerId.mockReturnValue(MOCK_KICKED_SOCKET_ID);
            playerService.kickPlayer.mockRejectedValue({ error: 'kick failed' });

            await expect(
                service.handlePlayerKick({
                    gameId: game.id,
                    requesterSocketId: MOCK_REQUESTER_SOCKET_ID,
                    kickedPlayerId: GameTestHelper.mockPlayer.id,
                }),
            ).rejects.toEqual({ error: 'kick failed' });

            expect(socketEmitService.emitAvailableGamesUpdate).toHaveBeenCalledTimes(0);
            expect(socketEmitService.emitUpdateGame).toHaveBeenCalledTimes(0);
            expect(socketEmitService.emitLobbyNotification).toHaveBeenCalledTimes(0);
            expect(eventEmitter.emitAsync).toHaveBeenCalledTimes(0);
        });
    });
});
