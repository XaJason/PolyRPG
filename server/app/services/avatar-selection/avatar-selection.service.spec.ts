/**
 * TESTING STRATEGY (SPRINT 2)
 * Verifies AvatarSelectionService logic in isolation: avatar selection, avatar release,
 * conflict detection on both operations, and real-time socket emission of avatar
 * availability to players joining a lobby.
 * GameStoreService is mocked to eliminate database I/O and expose a controllable
 * in-memory Set for selectedAvatars.
 * SocketEmitService is mocked to intercept and assert socket emissions without
 * running a real WebSocket server.
 *
 * EDGE CASES:
 * - Avatar already taken: selectAvatar must reject with a Conflict error and must not
 *   emit, preventing two players from booking the same avatar.
 * - Avatar not in selected set: releaseAvatar must reject with a Conflict error and must
 *   not emit, keeping server state consistent when a player leaves.
 *
 * AI USAGE DECLARATION:
 * - Header comments
 * - Tests
 */

import {
    AvatarReleasedPayload,
    AvatarTakenPayload,
    PlayerJoinedLobbyRoomPayload,
} from '@app/common/interfaces/events/domain-event-payloads.interface';
import { AVATAR_ALREADY_SELECTED_MESSAGE, AVATAR_NOT_SELECTED_MESSAGE } from '@app/constants/avatar-selection.errors.constants';
import { FullGame } from '@app/game/interfaces/full-game.interface';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { ErrorType } from '@common/enum/error-type.enum';
import { Test, TestingModule } from '@nestjs/testing';
import { AvatarSelectionService } from './avatar-selection.service';

const MOCK_GAME_ID = 'test-game-1';
const MOCK_SOCKET_ID = 'test-socket-1';
const MOCK_AVATAR_INDEX_1 = 2;
const MOCK_AVATAR_INDEX_2 = 5;
const SWALLOW_ERROR: (err: unknown) => void = () => undefined;

describe('AvatarSelectionService', () => {
    let service: AvatarSelectionService;
    let gameStoreService: jest.Mocked<GameStoreService>;
    let socketEmitService: jest.Mocked<SocketEmitService>;

    beforeEach(async () => {
        const mockGameStoreService = {
            getFullGame: jest.fn<Promise<FullGame>, [string]>(),
        };

        const mockSocketEmitService: Partial<jest.Mocked<SocketEmitService>> = {
            emitTakenAvatars: jest.fn(),
            emitAvatarTaken: jest.fn(),
            emitAvatarReleased: jest.fn(),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                AvatarSelectionService,
                { provide: GameStoreService, useValue: mockGameStoreService },
                { provide: SocketEmitService, useValue: mockSocketEmitService },
            ],
        }).compile();

        service = module.get<AvatarSelectionService>(AvatarSelectionService);
        gameStoreService = module.get(GameStoreService);
        socketEmitService = module.get(SocketEmitService);
    });

    afterEach(() => jest.resetAllMocks());

    describe('Selected avatar lookup (getSelectedAvatars)', () => {
        it('returns an array of the currently selected avatar indexes', async () => {
            const selectedAvatars = new Set([MOCK_AVATAR_INDEX_1, MOCK_AVATAR_INDEX_2]);
            gameStoreService.getFullGame.mockResolvedValue({ selectedAvatars } as FullGame);

            const result = await service.getSelectedAvatars(MOCK_GAME_ID);

            expect(result).toEqual([MOCK_AVATAR_INDEX_1, MOCK_AVATAR_INDEX_2]);
        });

        it('returns an empty array when no avatars have been selected yet', async () => {
            gameStoreService.getFullGame.mockResolvedValue({ selectedAvatars: new Set() } as FullGame);

            const result = await service.getSelectedAvatars(MOCK_GAME_ID);

            expect(result).toEqual([]);
        });

        it('fetches the game with the provided gameId', async () => {
            gameStoreService.getFullGame.mockResolvedValue({ selectedAvatars: new Set() } as FullGame);

            await service.getSelectedAvatars(MOCK_GAME_ID);

            expect(gameStoreService.getFullGame).toHaveBeenCalledTimes(1);
            expect(gameStoreService.getFullGame).toHaveBeenCalledWith(MOCK_GAME_ID);
        });
    });

    describe('Lobby join synchronization (handlePlayerJoinedLobbyRoom)', () => {
        it('emits the current taken avatars to the joining player socket', async () => {
            const selectedAvatars = new Set([MOCK_AVATAR_INDEX_1]);
            gameStoreService.getFullGame.mockResolvedValue({ selectedAvatars } as FullGame);
            const payload: PlayerJoinedLobbyRoomPayload = { gameId: MOCK_GAME_ID, socketId: MOCK_SOCKET_ID };

            await service.handlePlayerJoinedLobbyRoom(payload);

            expect(socketEmitService.emitTakenAvatars).toHaveBeenCalledTimes(1);
            expect(socketEmitService.emitTakenAvatars).toHaveBeenCalledWith(MOCK_SOCKET_ID, {
                takenAvatars: [MOCK_AVATAR_INDEX_1],
            });
        });

        it('emits an empty takenAvatars list when no avatars are selected', async () => {
            gameStoreService.getFullGame.mockResolvedValue({ selectedAvatars: new Set() } as FullGame);
            const payload: PlayerJoinedLobbyRoomPayload = { gameId: MOCK_GAME_ID, socketId: MOCK_SOCKET_ID };

            await service.handlePlayerJoinedLobbyRoom(payload);

            expect(socketEmitService.emitTakenAvatars).toHaveBeenCalledWith(MOCK_SOCKET_ID, {
                takenAvatars: [],
            });
        });
    });

    describe('Avatar selection workflow (selectAvatar)', () => {
        it('adds the avatar index to the game selectedAvatars set', async () => {
            const selectedAvatars = new Set<number>();
            gameStoreService.getFullGame.mockResolvedValue({ selectedAvatars } as FullGame);

            await service.selectAvatar(MOCK_GAME_ID, MOCK_AVATAR_INDEX_1);

            expect(selectedAvatars.has(MOCK_AVATAR_INDEX_1)).toBe(true);
        });

        it('emits the avatar taken event with the correct gameId and avatarIndex', async () => {
            gameStoreService.getFullGame.mockResolvedValue({ selectedAvatars: new Set() } as FullGame);

            await service.selectAvatar(MOCK_GAME_ID, MOCK_AVATAR_INDEX_1);

            expect(socketEmitService.emitAvatarTaken).toHaveBeenCalledTimes(1);
            expect(socketEmitService.emitAvatarTaken).toHaveBeenCalledWith(MOCK_GAME_ID, { avatarIndex: MOCK_AVATAR_INDEX_1 });
        });

        it('fetches the game with the provided gameId', async () => {
            gameStoreService.getFullGame.mockResolvedValue({ selectedAvatars: new Set() } as FullGame);

            await service.selectAvatar(MOCK_GAME_ID, MOCK_AVATAR_INDEX_1);

            expect(gameStoreService.getFullGame).toHaveBeenCalledTimes(1);
            expect(gameStoreService.getFullGame).toHaveBeenCalledWith(MOCK_GAME_ID);
        });

        it('rejects with a Conflict error when the avatar is already selected', async () => {
            gameStoreService.getFullGame.mockResolvedValue({ selectedAvatars: new Set([MOCK_AVATAR_INDEX_1]) } as FullGame);

            await expect(service.selectAvatar(MOCK_GAME_ID, MOCK_AVATAR_INDEX_1)).rejects.toMatchObject({
                type: ErrorType.Conflict,
                message: AVATAR_ALREADY_SELECTED_MESSAGE.replace('{avatarIndex}', String(MOCK_AVATAR_INDEX_1)),
            });
        });

        it('does not emit when the avatar is already taken', async () => {
            gameStoreService.getFullGame.mockResolvedValue({ selectedAvatars: new Set([MOCK_AVATAR_INDEX_1]) } as FullGame);

            await service.selectAvatar(MOCK_GAME_ID, MOCK_AVATAR_INDEX_1).catch(SWALLOW_ERROR);

            expect(socketEmitService.emitAvatarTaken).toHaveBeenCalledTimes(0);
        });

        it('does not mutate the selectedAvatars set when the avatar is already taken', async () => {
            const selectedAvatars = new Set([MOCK_AVATAR_INDEX_1]);
            gameStoreService.getFullGame.mockResolvedValue({ selectedAvatars } as FullGame);

            await service.selectAvatar(MOCK_GAME_ID, MOCK_AVATAR_INDEX_1).catch(SWALLOW_ERROR);

            expect(selectedAvatars.size).toBe(1);
        });
    });

    describe('AvatarTaken event delegation (handleAvatarTaken)', () => {
        it('delegates to selectAvatar with the correct gameId and avatarIndex', async () => {
            gameStoreService.getFullGame.mockResolvedValue({ selectedAvatars: new Set() } as FullGame);
            const payload: AvatarTakenPayload = { gameId: MOCK_GAME_ID, avatarIndex: MOCK_AVATAR_INDEX_1 };

            await service.handleAvatarTaken(payload);

            expect(gameStoreService.getFullGame).toHaveBeenCalledTimes(1);
            expect(gameStoreService.getFullGame).toHaveBeenCalledWith(MOCK_GAME_ID);
            expect(socketEmitService.emitAvatarTaken).toHaveBeenCalledWith(MOCK_GAME_ID, { avatarIndex: MOCK_AVATAR_INDEX_1 });
        });

        it('propagates the rejection when the avatar is already taken', async () => {
            gameStoreService.getFullGame.mockResolvedValue({ selectedAvatars: new Set([MOCK_AVATAR_INDEX_1]) } as FullGame);
            const payload: AvatarTakenPayload = { gameId: MOCK_GAME_ID, avatarIndex: MOCK_AVATAR_INDEX_1 };

            await expect(service.handleAvatarTaken(payload)).rejects.toMatchObject({
                type: ErrorType.Conflict,
            });
        });
    });

    describe('Avatar release workflow (releaseAvatar)', () => {
        it('removes the avatar index from the game selectedAvatars set', async () => {
            const selectedAvatars = new Set([MOCK_AVATAR_INDEX_1]);
            gameStoreService.getFullGame.mockResolvedValue({ selectedAvatars } as FullGame);

            await service.releaseAvatar(MOCK_GAME_ID, MOCK_AVATAR_INDEX_1);

            expect(selectedAvatars.has(MOCK_AVATAR_INDEX_1)).toBe(false);
        });

        it('emits the avatar released event with the correct gameId and avatarIndex', async () => {
            gameStoreService.getFullGame.mockResolvedValue({ selectedAvatars: new Set([MOCK_AVATAR_INDEX_1]) } as FullGame);

            await service.releaseAvatar(MOCK_GAME_ID, MOCK_AVATAR_INDEX_1);

            expect(socketEmitService.emitAvatarReleased).toHaveBeenCalledTimes(1);
            expect(socketEmitService.emitAvatarReleased).toHaveBeenCalledWith(MOCK_GAME_ID, { avatarIndex: MOCK_AVATAR_INDEX_1 });
        });

        it('fetches the game with the provided gameId', async () => {
            gameStoreService.getFullGame.mockResolvedValue({ selectedAvatars: new Set([MOCK_AVATAR_INDEX_1]) } as FullGame);

            await service.releaseAvatar(MOCK_GAME_ID, MOCK_AVATAR_INDEX_1);

            expect(gameStoreService.getFullGame).toHaveBeenCalledTimes(1);
            expect(gameStoreService.getFullGame).toHaveBeenCalledWith(MOCK_GAME_ID);
        });

        it('rejects with a Conflict error when the avatar is not in the selected set', async () => {
            gameStoreService.getFullGame.mockResolvedValue({ selectedAvatars: new Set() } as FullGame);

            await expect(service.releaseAvatar(MOCK_GAME_ID, MOCK_AVATAR_INDEX_1)).rejects.toMatchObject({
                type: ErrorType.Conflict,
                message: AVATAR_NOT_SELECTED_MESSAGE.replace('{avatarIndex}', String(MOCK_AVATAR_INDEX_1)),
            });
        });

        it('does not emit when the avatar is not in the selected set', async () => {
            gameStoreService.getFullGame.mockResolvedValue({ selectedAvatars: new Set() } as FullGame);

            await service.releaseAvatar(MOCK_GAME_ID, MOCK_AVATAR_INDEX_1).catch(SWALLOW_ERROR);

            expect(socketEmitService.emitAvatarReleased).toHaveBeenCalledTimes(0);
        });

        it('does not mutate the selectedAvatars set when the avatar was never selected', async () => {
            const selectedAvatars = new Set([MOCK_AVATAR_INDEX_1]);
            gameStoreService.getFullGame.mockResolvedValue({ selectedAvatars } as FullGame);

            await service.releaseAvatar(MOCK_GAME_ID, MOCK_AVATAR_INDEX_2).catch(SWALLOW_ERROR);

            expect(selectedAvatars.has(MOCK_AVATAR_INDEX_1)).toBe(true);
            expect(selectedAvatars.size).toBe(1);
        });
    });

    describe('AvatarReleased event delegation (handleAvatarReleased)', () => {
        it('delegates to releaseAvatar with the correct gameId and avatarIndex', async () => {
            gameStoreService.getFullGame.mockResolvedValue({ selectedAvatars: new Set([MOCK_AVATAR_INDEX_1]) } as FullGame);
            const payload: AvatarReleasedPayload = { gameId: MOCK_GAME_ID, avatarIndex: MOCK_AVATAR_INDEX_1 };

            await service.handleAvatarReleased(payload);

            expect(gameStoreService.getFullGame).toHaveBeenCalledTimes(1);
            expect(gameStoreService.getFullGame).toHaveBeenCalledWith(MOCK_GAME_ID);
            expect(socketEmitService.emitAvatarReleased).toHaveBeenCalledWith(MOCK_GAME_ID, { avatarIndex: MOCK_AVATAR_INDEX_1 });
        });

        it('propagates the rejection when the avatar is not in the selected set', async () => {
            gameStoreService.getFullGame.mockResolvedValue({ selectedAvatars: new Set() } as FullGame);
            const payload: AvatarReleasedPayload = { gameId: MOCK_GAME_ID, avatarIndex: MOCK_AVATAR_INDEX_1 };

            await expect(service.handleAvatarReleased(payload)).rejects.toMatchObject({
                type: ErrorType.Conflict,
            });
        });
    });
});
