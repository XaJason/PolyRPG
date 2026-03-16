/**
 * TEST STRATEGY
 * Gateway event emission and socket room management
 *
 * EDGE CASES:
 * - Various socket room join operations (GameMapRoom, AvailableGamesRoom, GameLobbyRoom, GameRoom, ChatRoom)
 * - Event emission for avatar selection, player kick, and messaging
 * - Socket disconnection and module cleanup
 * - Error handling in onModuleDestroy
 */

import { DomainEvents } from '@app/enum/domain-events.enum';
import { GeneralGateway } from '@app/gateways/general/general.gateway';
import { buildRoomName } from '@app/utils/socket-room.utils';
import { SocketRooms } from '@common/enum/rooms.enum';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Server, Socket } from 'socket.io';

describe('GeneralGateway', () => {
    let gateway: GeneralGateway;
    let mockServer: jest.Mocked<Server>;
    let mockSocket: jest.Mocked<Socket>;
    let mockEventEmitter: jest.Mocked<EventEmitter2>;
    const GAME_ID = 'game-123';
    const gameIdPayload = { gameId: GAME_ID };

    beforeEach(() => {
        mockSocket = {
            join: jest.fn(),
            leave: jest.fn(),
            rooms: new Set(['test-socket-id']),
            id: 'test-socket-id',
        } as unknown as jest.Mocked<Socket>;

        mockServer = {
            close: jest.fn((cb: (err?: Error) => void) => cb()),
        } as unknown as jest.Mocked<Server>;

        mockEventEmitter = {
            emitAsync: jest.fn().mockResolvedValue([]),
        } as unknown as jest.Mocked<EventEmitter2>;

        gateway = new GeneralGateway(mockEventEmitter);
        (gateway as unknown as { server: Server }).server = mockServer;

        jest.clearAllMocks();
    });

    it('should be defined', () => {
        expect(gateway).toBeDefined();
    });

    describe('buildRoomName utility', () => {
        it.each([
            ['GameLobbyRoom', 'game-1', 'GameLobbyRoomgame-1'],
            ['GameRoom', 'game-2', 'GameRoomgame-2'],
            ['ChatRoom', 'game-3', 'ChatRoomgame-3'],
            ['', 'id', 'id'],
        ])('should construct room name from base %s and id %s', (base, id, expected) => {
            const result = buildRoomName(base, id);
            expect(result).toBe(expected);
        });
    });

    describe('getServer', () => {
        it('should return the websocket server instance', () => {
            const server = gateway.getServer();
            expect(server).toBe(mockServer);
        });
    });

    describe('getSocketById', () => {
        it('should return the socket when it exists', () => {
            const socketsMap = new Map([['test-socket-id', mockSocket]]);
            (mockServer as unknown as { sockets: { sockets: Map<string, Socket> } }).sockets = { sockets: socketsMap };

            const result = gateway.getSocketById('test-socket-id');
            expect(result).toBe(mockSocket);
        });

        it('should return undefined when socket does not exist', () => {
            const socketsMap = new Map<string, Socket>();
            (mockServer as unknown as { sockets: { sockets: Map<string, Socket> } }).sockets = { sockets: socketsMap };

            const result = gateway.getSocketById('non-existent-id');
            expect(result).toBeUndefined();
        });
    });

    describe('Room Join Handlers', () => {
        describe('handleJoinAdminRoom (GameMapRoom)', () => {
            it('should join socket to GameMapRoom', () => {
                gateway.handleJoinAdminRoom(mockSocket);

                expect(mockSocket.join).toHaveBeenCalledWith(SocketRooms.GameMapRoom);
            });
        });

        describe('handleJoinAvailableGamesRoom', () => {
            it('should join socket to AvailableGamesRoom', async () => {
                await gateway.handleJoinAvailableGamesRoom(mockSocket);

                expect(mockSocket.join).toHaveBeenCalledWith(SocketRooms.AvailableGamesRoom);
                expect(mockEventEmitter.emitAsync).toHaveBeenCalledWith(DomainEvents.PlayerJoinedAvailableGamesRoom, {});
            });
        });

        describe('handleJoinGameLobbyRoom', () => {
            it('should join socket to GameLobbyRoom with correct game ID', async () => {
                const data = { ...gameIdPayload };

                await gateway.handleJoinGameLobbyRoom(mockSocket, data);

                expect(mockSocket.join).toHaveBeenCalledWith('lobby-game-123');
                expect(mockEventEmitter.emitAsync).toHaveBeenCalledWith(DomainEvents.PlayerJoinedLobbyRoom, {
                    gameId: data.gameId,
                    socketId: mockSocket.id,
                });
            });

            it('should clear socket avatar selection cache on lobby join', () => {
                gateway.handleAvatarTaken(mockSocket, { gameId: 'game-1', avatarIndex: 2 });

                gateway.handleJoinGameLobbyRoom(mockSocket, { gameId: 'game-1' });
                gateway.handleDisconnect(mockSocket);

                expect(mockEventEmitter.emitAsync).not.toHaveBeenCalledWith(DomainEvents.AvatarReleased, {
                    gameId: 'game-1',
                    avatarIndex: 2,
                });
            });
        });

        describe('handleJoinGameRoom', () => {
            it('should join socket to GameRoom and emit event', async () => {
                const data = { ...gameIdPayload, playerId: 'player-1' };

                await gateway.handleJoinGameRoom(mockSocket, data);

                expect(mockSocket.join).toHaveBeenCalledWith('game-game-123');
                expect(mockEventEmitter.emitAsync).toHaveBeenCalledWith(DomainEvents.PlayerJoinedGameRoom, {
                    gameId: data.gameId,
                    playerId: data.playerId,
                    socketId: mockSocket.id,
                });
            });
        });

        describe('handleJoinChatRoom', () => {
            it('should join socket to ChatRoom with correct game ID', async () => {
                const data = gameIdPayload;

                await gateway.handleJoinChatRoom(mockSocket, data);

                expect(mockSocket.join).toHaveBeenCalledWith('chat-game-123');
                expect(mockSocket.leave).not.toHaveBeenCalled();
            });

            it('should leave previous chat room before joining another one', async () => {
                (mockSocket as unknown as { rooms: Set<string> }).rooms = new Set(['test-socket-id', 'chat-old-game', 'game-old-game']);

                await gateway.handleJoinChatRoom(mockSocket, { gameId: 'new-game' });

                expect(mockSocket.leave).toHaveBeenCalledTimes(1);
                expect(mockSocket.leave).toHaveBeenCalledWith('chat-old-game');
                expect(mockSocket.join).toHaveBeenCalledWith('chat-new-game');
            });
        });
    });

    describe('Event Emission Handlers', () => {
        describe('handleAvatarTaken', () => {
            it('should emit AvatarTaken event', () => {
                const data = { gameId: 'game-1', avatarIndex: 5 };

                gateway.handleAvatarTaken(mockSocket, data);

                expect(mockEventEmitter.emitAsync).toHaveBeenCalledWith(DomainEvents.AvatarTaken, {
                    gameId: data.gameId,
                    avatarIndex: data.avatarIndex,
                });
            });

            it('should ignore avatar switch without explicit release for same socket', () => {
                gateway.handleAvatarTaken(mockSocket, { gameId: 'game-1', avatarIndex: 1 });
                gateway.handleAvatarTaken(mockSocket, { gameId: 'game-1', avatarIndex: 2 });

                expect(mockEventEmitter.emitAsync).toHaveBeenCalledWith(DomainEvents.AvatarTaken, {
                    gameId: 'game-1',
                    avatarIndex: 1,
                });
                expect(mockEventEmitter.emitAsync).toHaveBeenCalledTimes(1);
            });

            it('should ignore duplicate AvatarTaken for same socket selection', () => {
                gateway.handleAvatarTaken(mockSocket, { gameId: 'game-1', avatarIndex: 1 });
                gateway.handleAvatarTaken(mockSocket, { gameId: 'game-1', avatarIndex: 1 });

                expect(mockEventEmitter.emitAsync).toHaveBeenCalledTimes(1);
            });
        });

        describe('handleAvatarReleased', () => {
            it('should emit AvatarReleased event', () => {
                const data = { gameId: 'game-1', avatarIndex: 3 };

                gateway.handleAvatarReleased(mockSocket, data);

                expect(mockEventEmitter.emitAsync).toHaveBeenCalledWith(DomainEvents.AvatarReleased, {
                    gameId: data.gameId,
                    avatarIndex: data.avatarIndex,
                });
            });
        });

        describe('handlePlayerKick', () => {
            it('should emit PlayerKick event with requester socket ID', () => {
                const data = { ...gameIdPayload, kickedPlayerId: 'player-1' };

                gateway.handlePlayerKick(mockSocket, data);

                expect(mockEventEmitter.emitAsync).toHaveBeenCalledWith(DomainEvents.PlayerKick, {
                    gameId: data.gameId,
                    kickedPlayerId: data.kickedPlayerId,
                    requesterSocketId: mockSocket.id,
                });
            });
        });

        describe('handleSendMessage', () => {
            it('should emit MessageSent event with socket ID included', () => {
                const data = { message: 'Hello!', ...gameIdPayload };

                gateway.handleSendMessage(mockSocket, data);

                expect(mockEventEmitter.emitAsync).toHaveBeenCalledWith(DomainEvents.MessageSent, {
                    message: data.message,
                    gameId: data.gameId,
                    socketId: mockSocket.id,
                });
            });
        });
    });

    describe('handleDisconnect', () => {
        it('should emit PlayerSocketDisconnected event with socket ID', () => {
            gateway.handleDisconnect(mockSocket);

            expect(mockEventEmitter.emitAsync).toHaveBeenCalledWith(DomainEvents.PlayerSocketDisconnected, {
                socketId: mockSocket.id,
            });
        });

        it('should emit AvatarReleased when socket disconnects with selected avatar', () => {
            gateway.handleAvatarTaken(mockSocket, { gameId: 'game-1', avatarIndex: 4 });

            gateway.handleDisconnect(mockSocket);

            expect(mockEventEmitter.emitAsync).toHaveBeenCalledWith(DomainEvents.AvatarReleased, {
                gameId: 'game-1',
                avatarIndex: 4,
            });
        });
    });

    describe('onModuleDestroy', () => {
        it('should close server without error', async () => {
            (mockServer.close as unknown as jest.Mock<void, [(err?: Error) => void]>) = jest.fn((cb: (err?: Error) => void) => {
                cb();
            });

            await expect(gateway.onModuleDestroy()).resolves.toBeUndefined();
            expect(mockServer.close).toHaveBeenCalled();
        });

        it('should handle server close error', async () => {
            const closeError = new Error('Server close failed');
            (mockServer.close as unknown as jest.Mock<void, [(err?: Error) => void]>) = jest.fn((cb: (err?: Error) => void) => {
                cb(closeError);
            });

            await expect(gateway.onModuleDestroy()).rejects.toEqual(closeError);
        });

        it('should handle missing server', async () => {
            (gateway as unknown as { server: Server }).server = null;

            await expect(gateway.onModuleDestroy()).resolves.toBeUndefined();
            expect(mockServer.close).not.toHaveBeenCalled();
        });
    });
});
