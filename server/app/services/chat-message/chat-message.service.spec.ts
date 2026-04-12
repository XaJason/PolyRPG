/**
 * TEST STRATEGY
 * Validation category: Server service logic + Event-driven architecture
 *
 * CORE SCENARIOS:
 * - Message transformation: timestamp generation and payload structure
 *
 * ERROR SCENARIOS:
 * - handleMessageSent: Player not found from socket ID (500 Internal)
 * - handleMessageSent: Player not found in game (500 Internal)
 * - handleMessageSent: Game not found (propagated from GameStoreService)
 */

import { PLAYER_NOT_FOUND_FROM_SOCKET_MESSAGE, PLAYER_NOT_FOUND_IN_GAME_MESSAGE } from '@app/constants/chat-message.errors.constants';
import { GameTestHelper } from '@app/game.test-helper';
import { ErrorSchema } from '@app/common/interfaces/error.interface';
import { FullGame } from '@app/game/interfaces/full-game.interface';
import { ChatMessageService } from '@app/services/chat-message/chat-message.service';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { ErrorType } from '@common/enum/error-type.enum';
import { Test, TestingModule } from '@nestjs/testing';
import { randomUUID } from 'crypto';

describe('ChatMessageService', () => {
    let service: ChatMessageService;
    let socketEmitService: jest.Mocked<SocketEmitService>;
    let playerService: jest.Mocked<PlayerService>;
    let gameStoreService: jest.Mocked<GameStoreService>;

    const mockGame: FullGame = {
        ...GameTestHelper.mockGame,
        previewImage: '',
        selectedAvatars: new Set<number>(),
        players: [
            { ...GameTestHelper.mockHostPlayer, id: randomUUID(), name: 'Alice', avatarIndex: 1 },
            { ...GameTestHelper.mockPlayer, id: randomUUID(), name: 'Bob', avatarIndex: 2 },
        ],
    };

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                ChatMessageService,
                {
                    provide: SocketEmitService,
                    useValue: {
                        emitReceivedMessage: jest.fn(),
                    },
                },
                {
                    provide: PlayerService,
                    useValue: {
                        getPlayerAndGameFromSocketId: jest.fn(),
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

        service = module.get<ChatMessageService>(ChatMessageService);
        socketEmitService = module.get(SocketEmitService) as jest.Mocked<SocketEmitService>;
        playerService = module.get(PlayerService) as jest.Mocked<PlayerService>;
        gameStoreService = module.get(GameStoreService) as jest.Mocked<GameStoreService>;

        jest.clearAllMocks();
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('handleMessageSent', () => {
        let socketId: string;
        let gameId: string;
        let playerId: string;

        beforeEach(() => {
            socketId = 'ojIckSD2jqNzOqIrAGzL';
            gameId = randomUUID();
            playerId = randomUUID();
        });

        it('should emit message with player name', async () => {
            const message = 'Hi';
            const actualPlayerId = mockGame.players[0].id;

            playerService.getPlayerAndGameFromSocketId.mockReturnValue({ playerId: actualPlayerId, gameId });
            gameStoreService.getFullGame.mockResolvedValue({ ...mockGame, id: gameId });

            await service.handleMessageSent({ socketId, gameId, message });

            expect(playerService.getPlayerAndGameFromSocketId).toHaveBeenCalledWith(socketId);
            expect(gameStoreService.getFullGame).toHaveBeenCalledWith(gameId);
            expect(socketEmitService.emitReceivedMessage).toHaveBeenCalledWith(
                gameId,
                {
                    message,
                    senderName: mockGame.players[0].name,
                    time: expect.any(String),
                },
                socketId,
            );
        });

        it('should reject when player not found from socket ID', async () => {
            socketId = 'ojIckSD2jqNzOqIrAGz1';
            const message = 'Hello';

            playerService.getPlayerAndGameFromSocketId.mockReturnValue(null);

            await expect(service.handleMessageSent({ socketId, gameId, message })).rejects.toEqual({
                type: ErrorType.Internal,
                message: PLAYER_NOT_FOUND_FROM_SOCKET_MESSAGE,
            } as ErrorSchema);

            expect(socketEmitService.emitReceivedMessage).not.toHaveBeenCalled();
        });

        it('should reject when player not found in game', async () => {
            const message = 'Hello';
            playerId = randomUUID();

            playerService.getPlayerAndGameFromSocketId.mockReturnValue({ playerId, gameId });
            gameStoreService.getFullGame.mockResolvedValue({ ...mockGame, id: gameId });

            await expect(service.handleMessageSent({ socketId, gameId, message })).rejects.toEqual({
                type: ErrorType.Internal,
                message: PLAYER_NOT_FOUND_IN_GAME_MESSAGE,
            } as ErrorSchema);

            expect(socketEmitService.emitReceivedMessage).not.toHaveBeenCalled();
        });

        it('should propagate error when game not found', async () => {
            gameId = randomUUID();
            const message = 'Hello';
            const error = {
                type: ErrorType.NotFound,
                message: 'Game not found',
            } as ErrorSchema;

            playerService.getPlayerAndGameFromSocketId.mockReturnValue({ playerId, gameId });
            gameStoreService.getFullGame.mockRejectedValue(error);

            await expect(service.handleMessageSent({ socketId, gameId, message })).rejects.toEqual(error);

            expect(socketEmitService.emitReceivedMessage).not.toHaveBeenCalled();
        });

        it('should handle multiple players sending messages', async () => {
            const player0Id = mockGame.players[0].id;
            const player1Id = mockGame.players[1].id;

            playerService.getPlayerAndGameFromSocketId.mockReturnValueOnce({ playerId: player0Id, gameId });
            gameStoreService.getFullGame.mockResolvedValue({ ...mockGame, id: gameId });

            const socketId1 = 'ojIckSD2jqNzOqIrAGz2';
            await service.handleMessageSent({ socketId: socketId1, gameId, message: 'First message' });

            playerService.getPlayerAndGameFromSocketId.mockReturnValueOnce({ playerId: player1Id, gameId });
            gameStoreService.getFullGame.mockResolvedValue({ ...mockGame, id: gameId });

            const socketId2 = 'ojIckSD2jqszOqIrAGz2';
            await service.handleMessageSent({ socketId: socketId2, gameId, message: 'Second message' });

            expect(socketEmitService.emitReceivedMessage).toHaveBeenCalledTimes(2);
            expect(socketEmitService.emitReceivedMessage).toHaveBeenNthCalledWith(
                1,
                gameId,
                {
                    message: 'First message',
                    senderName: mockGame.players[0].name,
                    time: expect.any(String),
                },
                socketId1,
            );
            expect(socketEmitService.emitReceivedMessage).toHaveBeenNthCalledWith(
                2,
                gameId,
                {
                    message: 'Second message',
                    senderName: mockGame.players[1].name,
                    time: expect.any(String),
                },
                socketId2,
            );
        });

        it('should generate timestamp in ISO format', async () => {
            const message = 'Hello';
            const actualPlayerId = mockGame.players[0].id;

            playerService.getPlayerAndGameFromSocketId.mockReturnValue({ playerId: actualPlayerId, gameId });
            gameStoreService.getFullGame.mockResolvedValue({ ...mockGame, id: gameId });

            await service.handleMessageSent({ socketId, gameId, message });

            const emitMock = socketEmitService.emitReceivedMessage.mock;
            const firstCall = emitMock.calls[0];
            const emitCall = firstCall[1];
            expect(emitCall.time).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/); // iso regex time format YYYY-MM-DDTHH:mm:ss.sssZ
        });
    });
});
