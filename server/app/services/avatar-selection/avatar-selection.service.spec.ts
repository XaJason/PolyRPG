/* eslint-disable @typescript-eslint/no-magic-numbers  -- We want to be able to test more than 3 avatars so we need to allow magic numbers in this test */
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

import { GameTestHelper } from '@app/game.test-helper';
import { ErrorSchema } from '@app/model/schema/error.interface';
import { FullGame } from '@app/model/schema/full-game.interface';
import { GameStoreService } from '@app/services/game/game-store.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { ErrorType } from '@common/enum/error-type.enum';
import { Test, TestingModule } from '@nestjs/testing';
import { AvatarSelectionService } from './avatar-selection.service';

describe('AvatarSelectionService', () => {
    let service: AvatarSelectionService;
    let socketEmitService: jest.Mocked<SocketEmitService>;
    let gameStoreService: jest.Mocked<GameStoreService>;

    const mockGame: FullGame = {
        ...GameTestHelper.mockGame,
        previewImage: '',
        selectedAvatars: new Set<number>() as Set<number>,
    };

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
            const gameId = 'game-1';
            const socketId = 'socket-1';
            const avatars = [1, 2, 3];
            const selectedAvatars = new Set<number>(avatars);
            const game = { ...mockGame, id: gameId, selectedAvatars };

            gameStoreService.getFullGame.mockResolvedValue(game);

            await service.handlePlayerJoinedLobbyRoom({ gameId, socketId });

            expect(gameStoreService.getFullGame).toHaveBeenCalledWith(gameId);
            expect(socketEmitService.emitTakenAvatars).toHaveBeenCalledWith(socketId, {
                takenAvatars: avatars,
            });
        });
    });

    describe('getSelectedAvatars', () => {
        it('should return selected avatars', async () => {
            const gameId = 'game-1';
            const avatars = [1, 3, 5];
            const selectedAvatars = new Set<number>(avatars);
            const game = { ...mockGame, id: gameId, selectedAvatars };

            gameStoreService.getFullGame.mockResolvedValue(game);

            const result = await service.getSelectedAvatars(gameId);

            expect(result).toEqual(avatars);
        });

        it('should propagate error when game not found', async () => {
            const gameId = 'invalid-game';
            const error = {
                type: ErrorType.NotFound,
                message: 'Game not found',
            } as ErrorSchema;

            gameStoreService.getFullGame.mockRejectedValue(error);

            await expect(service.getSelectedAvatars(gameId)).rejects.toEqual(error);
        });
    });

    describe('handleAvatarTaken', () => {
        it('should select avatar', async () => {
            const gameId = 'game-1';
            const avatarIndex = 2;
            const game = { ...mockGame, id: gameId, selectedAvatars: new Set<number>() };

            gameStoreService.getFullGame.mockResolvedValue(game);

            await service.handleAvatarTaken({ gameId, avatarIndex });

            expect(gameStoreService.getFullGame).toHaveBeenCalledWith(gameId);
            expect(game.selectedAvatars.has(avatarIndex)).toBe(true);
            expect(socketEmitService.emitAvatarTaken).toHaveBeenCalledWith(gameId, { avatarIndex });
        });
    });

    describe('selectAvatar', () => {
        it('should add avatar to selected set', async () => {
            const gameId = 'game-1';
            const avatarIndex = 1;
            const game = { ...mockGame, id: gameId, selectedAvatars: new Set<number>() };

            gameStoreService.getFullGame.mockResolvedValue(game);

            await service.selectAvatar(gameId, avatarIndex);

            expect(game.selectedAvatars.has(avatarIndex)).toBe(true);
            expect(socketEmitService.emitAvatarTaken).toHaveBeenCalledWith(gameId, { avatarIndex });
        });

        it('should reject when avatar is already selected', async () => {
            const gameId = 'game-1';
            const avatarIndex = 0;
            const game = { ...mockGame, id: gameId, selectedAvatars: new Set<number>([avatarIndex]) };

            gameStoreService.getFullGame.mockResolvedValue(game);

            await expect(service.selectAvatar(gameId, avatarIndex)).rejects.toEqual({
                type: ErrorType.Conflict,
                message: AvatarSelectionService.avatarAlreadySelectedMessage.replace('{avatarIndex}', String(avatarIndex)),
            } as ErrorSchema);

            expect(socketEmitService.emitAvatarTaken).not.toHaveBeenCalled();
        });

        it('should handle multiple avatar selections in sequence', async () => {
            const gameId = 'game-123';
            const game = { ...mockGame, id: gameId, selectedAvatars: new Set<number>() };

            gameStoreService.getFullGame.mockResolvedValue(game);

            await service.selectAvatar(gameId, 1);
            await service.selectAvatar(gameId, 2);
            await service.selectAvatar(gameId, 3);

            expect(game.selectedAvatars.size).toBe(3);
            expect(Array.from(game.selectedAvatars)).toEqual([1, 2, 3]);
            expect(socketEmitService.emitAvatarTaken).toHaveBeenCalledTimes(3);
        });

        it('should propagate error when game not found', async () => {
            const gameId = 'invalid-game';
            const avatarIndex = 1;
            const error = {
                type: ErrorType.NotFound,
                message: 'Game not found',
            } as ErrorSchema;

            gameStoreService.getFullGame.mockRejectedValue(error);

            await expect(service.selectAvatar(gameId, avatarIndex)).rejects.toEqual(error);
        });
    });

    describe('handleAvatarReleased', () => {
        it('should release avatar', async () => {
            const gameId = 'game-1';
            const avatarIndex = 2;
            const game = { ...mockGame, id: gameId, selectedAvatars: new Set<number>([avatarIndex]) };

            gameStoreService.getFullGame.mockResolvedValue(game);

            await service.handleAvatarReleased({ gameId, avatarIndex });

            expect(gameStoreService.getFullGame).toHaveBeenCalledWith(gameId);
            expect(game.selectedAvatars.has(avatarIndex)).toBe(false);
            expect(socketEmitService.emitAvatarReleased).toHaveBeenCalledWith(gameId, { avatarIndex });
        });
    });

    describe('releaseAvatar', () => {
        it('should remove avatar from selected set', async () => {
            const gameId = 'game-1';
            const avatarIndex = 1;
            const game = { ...mockGame, id: gameId, selectedAvatars: new Set<number>([avatarIndex]) };

            gameStoreService.getFullGame.mockResolvedValue(game);

            await service.releaseAvatar(gameId, avatarIndex);

            expect(game.selectedAvatars.has(avatarIndex)).toBe(false);
            expect(socketEmitService.emitAvatarReleased).toHaveBeenCalledWith(gameId, { avatarIndex });
        });

        it('should reject when avatar is not selected', async () => {
            const gameId = 'game-1';
            const avatarIndex = 0;
            const game = { ...mockGame, id: gameId, selectedAvatars: new Set<number>() };

            gameStoreService.getFullGame.mockResolvedValue(game);

            await expect(service.releaseAvatar(gameId, avatarIndex)).rejects.toEqual({
                type: ErrorType.Conflict,
                message: AvatarSelectionService.avatarNotSelectedMessage.replace('{avatarIndex}', String(avatarIndex)),
            } as ErrorSchema);

            expect(socketEmitService.emitAvatarReleased).not.toHaveBeenCalled();
        });

        it('should handle multiple avatar releases in sequence', async () => {
            const gameId = 'game-123';
            const game = { ...mockGame, id: gameId, selectedAvatars: new Set<number>([1, 2, 3]) };

            gameStoreService.getFullGame.mockResolvedValue(game);

            await service.releaseAvatar(gameId, 1);
            await service.releaseAvatar(gameId, 2);
            await service.releaseAvatar(gameId, 3);

            expect(game.selectedAvatars.size).toBe(0);
            expect(socketEmitService.emitAvatarReleased).toHaveBeenCalledTimes(3);
        });

        it('should propagate error when game not found', async () => {
            const gameId = 'invalid-game';
            const avatarIndex = 1;
            const error = {
                type: ErrorType.NotFound,
                message: 'Game not found',
            } as ErrorSchema;

            gameStoreService.getFullGame.mockRejectedValue(error);

            await expect(service.releaseAvatar(gameId, avatarIndex)).rejects.toEqual(error);
        });
    });
});
