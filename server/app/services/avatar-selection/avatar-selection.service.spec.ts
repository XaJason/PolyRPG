/**
 * TEST STRATEGY
 * Validation category: Server service logic + Event-driven architecture
 *
 * EDGE CASES:
 * - selectAvatar: Avatar already selected (409 Conflict)
 * - releaseAvatar: Avatar not selected (409 Conflict)
 * - getSelectedAvatars: Game not found
 * - Event handlers: Async event handling with proper payload validation
 * - Set-based tracking: Multiple avatars selected/released in sequence
 */

import { AVATAR_ALREADY_SELECTED_MESSAGE, AVATAR_NOT_SELECTED_MESSAGE } from '@app/constants/avatar-selection.errors.constants';
import { GameTestHelper } from '@app/game.test-helper';
import { ErrorSchema } from '@app/model/schema/error.interface';
import { FullGame } from '@app/model/schema/full-game.interface';
import { AvatarSelectionService } from '@app/services/avatar-selection/avatar-selection.service';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { ErrorType } from '@common/enum/error-type.enum';
import { Test, TestingModule } from '@nestjs/testing';

const VALID_AVATAR_INDEX_1 = 1;
const VALID_AVATAR_INDEX_2 = 2;
const VALID_AVATAR_INDEX_3 = 3;
const EXPECTED_CALLS = 3;

describe('AvatarSelectionService', () => {
    let service: AvatarSelectionService;
    let socketEmitService: jest.Mocked<SocketEmitService>;
    let gameStoreService: jest.Mocked<GameStoreService>;
    const DEFAULT_GAME_ID = 'game-1';
    const DEFAULT_SOCKET_ID = 'socket-1';
    const GAME_NOT_FOUND_ERROR: ErrorSchema = {
        type: ErrorType.NotFound,
        message: 'Game not found',
    };

    const mockGame: FullGame = {
        ...GameTestHelper.mockGame,
        previewImage: '',
        selectedAvatars: new Set<number>() as Set<number>,
    };

    const createGame = (gameId: string = DEFAULT_GAME_ID, avatars: number[] = []): FullGame => ({
        ...mockGame,
        id: gameId,
        selectedAvatars: new Set<number>(avatars),
    });

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                AvatarSelectionService,
                {
                    provide: SocketEmitService,
                    useValue: {
                        emitTakenAvatars: jest.fn(),
                        emitAvatarTaken: jest.fn(),
                        emitAvatarReleased: jest.fn(),
                    },
                },
                {
                    provide: GameStoreService,
                    useValue: {
                        getFullGame: jest.fn(),
                    },
                },
            ],
        }).compile();

        service = module.get<AvatarSelectionService>(AvatarSelectionService);
        socketEmitService = module.get(SocketEmitService) as jest.Mocked<SocketEmitService>;
        gameStoreService = module.get(GameStoreService) as jest.Mocked<GameStoreService>;

        jest.clearAllMocks();
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('handlePlayerJoinedLobbyRoom', () => {
        it('should emit taken avatars when player joins lobby', async () => {
            const avatars = [VALID_AVATAR_INDEX_1, VALID_AVATAR_INDEX_2, VALID_AVATAR_INDEX_3];
            const game = createGame(DEFAULT_GAME_ID, avatars);

            gameStoreService.getFullGame.mockResolvedValue(game);

            await service.handlePlayerJoinedLobbyRoom({ gameId: DEFAULT_GAME_ID, socketId: DEFAULT_SOCKET_ID });

            expect(gameStoreService.getFullGame).toHaveBeenCalledWith(DEFAULT_GAME_ID);
            expect(socketEmitService.emitTakenAvatars).toHaveBeenCalledWith(DEFAULT_SOCKET_ID, {
                takenAvatars: avatars,
            });
        });
    });

    describe('getSelectedAvatars', () => {
        it('should return selected avatars', async () => {
            const avatars = [VALID_AVATAR_INDEX_1, VALID_AVATAR_INDEX_2, VALID_AVATAR_INDEX_3];
            const game = createGame(DEFAULT_GAME_ID, avatars);

            gameStoreService.getFullGame.mockResolvedValue(game);

            const result = await service.getSelectedAvatars(DEFAULT_GAME_ID);

            expect(result).toEqual(avatars);
        });

        it('should propagate error when game not found', async () => {
            const gameId = 'invalid-game';
            gameStoreService.getFullGame.mockRejectedValue(GAME_NOT_FOUND_ERROR);

            await expect(service.getSelectedAvatars(gameId)).rejects.toEqual(GAME_NOT_FOUND_ERROR);
        });
    });

    describe('handleAvatarTaken', () => {
        it('should select avatar', async () => {
            const avatarIndex = VALID_AVATAR_INDEX_1;
            const game = createGame();

            gameStoreService.getFullGame.mockResolvedValue(game);

            await service.handleAvatarTaken({ gameId: DEFAULT_GAME_ID, avatarIndex });

            expect(gameStoreService.getFullGame).toHaveBeenCalledWith(DEFAULT_GAME_ID);
            expect(game.selectedAvatars.has(avatarIndex)).toBe(true);
            expect(socketEmitService.emitAvatarTaken).toHaveBeenCalledWith(DEFAULT_GAME_ID, { avatarIndex });
        });
    });

    describe('selectAvatar', () => {
        it('should add avatar to selected set', async () => {
            const avatarIndex = 1;
            const game = createGame();

            gameStoreService.getFullGame.mockResolvedValue(game);

            await service.selectAvatar(DEFAULT_GAME_ID, avatarIndex);

            expect(game.selectedAvatars.has(avatarIndex)).toBe(true);
            expect(socketEmitService.emitAvatarTaken).toHaveBeenCalledWith(DEFAULT_GAME_ID, { avatarIndex });
        });

        it('should reject when avatar is already selected', async () => {
            const avatarIndex = 0;
            const game = createGame(DEFAULT_GAME_ID, [avatarIndex]);

            gameStoreService.getFullGame.mockResolvedValue(game);

            await expect(service.selectAvatar(DEFAULT_GAME_ID, avatarIndex)).rejects.toEqual({
                type: ErrorType.Conflict,
                message: AVATAR_ALREADY_SELECTED_MESSAGE.replace('{avatarIndex}', String(avatarIndex)),
            } as ErrorSchema);

            expect(socketEmitService.emitAvatarTaken).not.toHaveBeenCalled();
        });

        it('should handle multiple avatar selections in sequence', async () => {
            const gameId = 'game-123';
            const game = createGame(gameId);

            gameStoreService.getFullGame.mockResolvedValue(game);

            await service.selectAvatar(gameId, VALID_AVATAR_INDEX_1);
            await service.selectAvatar(gameId, VALID_AVATAR_INDEX_2);
            await service.selectAvatar(gameId, VALID_AVATAR_INDEX_3);

            expect(game.selectedAvatars.size).toBe(EXPECTED_CALLS);
            expect(Array.from(game.selectedAvatars)).toEqual([VALID_AVATAR_INDEX_1, VALID_AVATAR_INDEX_2, VALID_AVATAR_INDEX_3]);
            expect(socketEmitService.emitAvatarTaken).toHaveBeenCalledTimes(EXPECTED_CALLS);
        });

        it('should propagate error when game not found', async () => {
            const gameId = 'invalid-game';
            const avatarIndex = 1;
            gameStoreService.getFullGame.mockRejectedValue(GAME_NOT_FOUND_ERROR);

            await expect(service.selectAvatar(gameId, avatarIndex)).rejects.toEqual(GAME_NOT_FOUND_ERROR);
        });
    });

    describe('handleAvatarReleased', () => {
        it('should release avatar', async () => {
            const avatarIndex = VALID_AVATAR_INDEX_1;
            const game = createGame(DEFAULT_GAME_ID, [avatarIndex]);

            gameStoreService.getFullGame.mockResolvedValue(game);

            await service.handleAvatarReleased({ gameId: DEFAULT_GAME_ID, avatarIndex });

            expect(gameStoreService.getFullGame).toHaveBeenCalledWith(DEFAULT_GAME_ID);
            expect(game.selectedAvatars.has(avatarIndex)).toBe(false);
            expect(socketEmitService.emitAvatarReleased).toHaveBeenCalledWith(DEFAULT_GAME_ID, { avatarIndex });
        });
    });

    describe('releaseAvatar', () => {
        it('should remove avatar from selected set', async () => {
            const avatarIndex = VALID_AVATAR_INDEX_1;
            const game = createGame(DEFAULT_GAME_ID, [avatarIndex]);

            gameStoreService.getFullGame.mockResolvedValue(game);

            await service.releaseAvatar(DEFAULT_GAME_ID, avatarIndex);

            expect(game.selectedAvatars.has(avatarIndex)).toBe(false);
            expect(socketEmitService.emitAvatarReleased).toHaveBeenCalledWith(DEFAULT_GAME_ID, { avatarIndex });
        });

        it('should reject when avatar is not selected', async () => {
            const avatarIndex = 0;
            const game = createGame();

            gameStoreService.getFullGame.mockResolvedValue(game);

            await expect(service.releaseAvatar(DEFAULT_GAME_ID, avatarIndex)).rejects.toEqual({
                type: ErrorType.Conflict,
                message: AVATAR_NOT_SELECTED_MESSAGE.replace('{avatarIndex}', String(avatarIndex)),
            } as ErrorSchema);

            expect(socketEmitService.emitAvatarReleased).not.toHaveBeenCalled();
        });

        it('should handle multiple avatar releases in sequence', async () => {
            const gameId = 'game-123';
            const game = createGame(gameId, [VALID_AVATAR_INDEX_1, VALID_AVATAR_INDEX_2, VALID_AVATAR_INDEX_3]);

            gameStoreService.getFullGame.mockResolvedValue(game);

            await service.releaseAvatar(gameId, VALID_AVATAR_INDEX_1);
            await service.releaseAvatar(gameId, VALID_AVATAR_INDEX_2);
            await service.releaseAvatar(gameId, VALID_AVATAR_INDEX_3);

            expect(game.selectedAvatars.size).toBe(0);
            expect(socketEmitService.emitAvatarReleased).toHaveBeenCalledTimes(EXPECTED_CALLS);
        });

        it('should propagate error when game not found', async () => {
            const gameId = 'invalid-game';
            const avatarIndex = VALID_AVATAR_INDEX_1;
            gameStoreService.getFullGame.mockRejectedValue(GAME_NOT_FOUND_ERROR);

            await expect(service.releaseAvatar(gameId, avatarIndex)).rejects.toEqual(GAME_NOT_FOUND_ERROR);
        });
    });
});
