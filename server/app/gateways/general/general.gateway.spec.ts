/**
 * TESTING STRATEGY (SPRINT 2)
 * Verifies GeneralGateway logic in isolation: socket room subscription and domain event
 * emission for available-games and lobby views, per-socket avatar selection guard,
 * avatar map cleanup on release and disconnect, lobby re-join resetting stale avatar
 * state, and server lifecycle teardown.
 * EventEmitter2 is mocked to intercept domain event emissions without spinning up a real
 * event bus, enabling direct assertion on event names and payloads.
 *
 * EDGE CASES:
 * - Double avatar selection: handleAvatarTaken must ignore a second call while the
 *   socket already holds a selection, preventing two concurrent claims on the same avatar.
 * - Lobby re-join clears stale selection: handleJoinGameLobbyRoom must delete any existing
 *   avatar map entry so a subsequent disconnect cannot emit a spurious AvatarReleased.
 * - Disconnect with no selection: handleDisconnect must not emit AvatarReleased when the
 *   socket never selected an avatar, avoiding phantom release events.
 * - Disconnect emission order: AvatarReleased must be emitted before
 *   PlayerSocketDisconnected so consumers can react to the release while the player
 *   context is still valid.
 * - Previous chat room eviction: handleJoinChatRoom must leave any existing chat room
 *   before joining a new one, preventing a socket from listening in two chat rooms.
 *
 * Sprint 3 adds:
 * - Combat message handlers: `handlePlayerAttack` and `handleChoosePosture` domain-event emission.
 * - Game-over guard behavior: combat events are ignored when the game is marked finished.
 *
 * AI USAGE DECLARATION:
 * - Header comments
 * - Tests
 */

import { DomainEvents } from '@app/enum/domain-events.enum';
import { GeneralGateway } from '@app/gateways/general/general.gateway';
import { buildRoomName } from '@app/utils/socket-room.utils';
import { SocketRooms } from '@app/enum/rooms.enum';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Test, TestingModule } from '@nestjs/testing';
import { Server, Socket } from 'socket.io';
import { Direction } from '@common/enum/direction.enum';
import { CombatPosture } from '@common/enum/combat-posture.enum';

const MOCK_GAME_ID = 'game-123';
const MOCK_SOCKET_ID = 'test-socket-id';
const MOCK_PLAYER_ID = 'player-1';
const MOCK_AVATAR_INDEX = 3;
const MOCK_AVATAR_INDEX_ALT = 7;

describe('GeneralGateway', () => {
    let gateway: GeneralGateway;
    let mockServer: jest.Mocked<Server>;
    let mockSocket: jest.Mocked<Socket>;
    let mockEventEmitter: jest.Mocked<EventEmitter2>;

    beforeEach(async () => {
        mockSocket = {
            join: jest.fn(),
            leave: jest.fn(),
            rooms: new Set([MOCK_SOCKET_ID]),
            id: MOCK_SOCKET_ID,
        } as unknown as jest.Mocked<Socket>;

        mockServer = {
            close: jest.fn((cb: (err?: Error) => void) => cb()),
        } as unknown as jest.Mocked<Server>;

        mockEventEmitter = {
            emitAsync: jest.fn().mockResolvedValue([]),
        } as unknown as jest.Mocked<EventEmitter2>;

        const module: TestingModule = await Test.createTestingModule({
            providers: [GeneralGateway, { provide: EventEmitter2, useValue: mockEventEmitter }],
        }).compile();

        gateway = module.get<GeneralGateway>(GeneralGateway);
        gateway['server'] = mockServer;
    });

    afterEach(() => jest.resetAllMocks());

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
            const socketsMap = new Map<string, Socket>([[MOCK_SOCKET_ID, mockSocket]]);
            (mockServer as unknown as { sockets: { sockets: Map<string, Socket> } }).sockets = { sockets: socketsMap };

            const result = gateway.getSocketById(MOCK_SOCKET_ID);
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
        describe('handleJoinAdminRoom', () => {
            it('should join socket to GameMapRoom', async () => {
                await gateway.handleJoinAdminRoom(mockSocket);

                expect(mockSocket.join).toHaveBeenCalledTimes(1);
                expect(mockSocket.join).toHaveBeenCalledWith(SocketRooms.GameMapRoom);
            });
        });

        describe('handleJoinAvailableGamesRoom', () => {
            it('should join socket to AvailableGamesRoom', async () => {
                await gateway.handleJoinAvailableGamesRoom(mockSocket);

                expect(mockSocket.join).toHaveBeenCalledTimes(1);
                expect(mockSocket.join).toHaveBeenCalledWith(SocketRooms.AvailableGamesRoom);
            });

            it('should emit PlayerJoinedAvailableGamesRoom with empty payload', async () => {
                await gateway.handleJoinAvailableGamesRoom(mockSocket);

                expect(mockEventEmitter.emitAsync).toHaveBeenCalledTimes(1);
                expect(mockEventEmitter.emitAsync).toHaveBeenCalledWith(DomainEvents.PlayerJoinedAvailableGamesRoom, {});
            });
        });

        describe('handleJoinGameLobbyRoom', () => {
            it('should join socket to the correct GameLobbyRoom', async () => {
                await gateway.handleJoinGameLobbyRoom(mockSocket, { gameId: MOCK_GAME_ID });

                expect(mockSocket.join).toHaveBeenCalledTimes(1);
                expect(mockSocket.join).toHaveBeenCalledWith(buildRoomName(SocketRooms.GameLobbyRoom, MOCK_GAME_ID));
            });

            it('should emit PlayerJoinedLobbyRoom with gameId and socketId', async () => {
                await gateway.handleJoinGameLobbyRoom(mockSocket, { gameId: MOCK_GAME_ID });

                expect(mockEventEmitter.emitAsync).toHaveBeenCalledTimes(1);
                expect(mockEventEmitter.emitAsync).toHaveBeenCalledWith(DomainEvents.PlayerJoinedLobbyRoom, {
                    gameId: MOCK_GAME_ID,
                    socketId: MOCK_SOCKET_ID,
                });
            });

            it('should delete the socket avatar entry from the map on lobby join', async () => {
                gateway.handleAvatarTaken(mockSocket, { gameId: MOCK_GAME_ID, avatarIndex: MOCK_AVATAR_INDEX });

                await gateway.handleJoinGameLobbyRoom(mockSocket, { gameId: MOCK_GAME_ID });

                expect(gateway['socketToAvatarMap'].has(MOCK_SOCKET_ID)).toBe(false);
            });

            it('should not emit AvatarReleased on disconnect after re-joining the lobby', async () => {
                gateway.handleAvatarTaken(mockSocket, { gameId: MOCK_GAME_ID, avatarIndex: MOCK_AVATAR_INDEX });
                await gateway.handleJoinGameLobbyRoom(mockSocket, { gameId: MOCK_GAME_ID });

                gateway.handleDisconnect(mockSocket);

                expect(mockEventEmitter.emitAsync).not.toHaveBeenCalledWith(DomainEvents.AvatarReleased, {
                    gameId: MOCK_GAME_ID,
                    avatarIndex: MOCK_AVATAR_INDEX,
                });
            });
        });

        describe('handleJoinGameRoom', () => {
            it('should join socket to the correct GameRoom', async () => {
                await gateway.handleJoinGameRoom(mockSocket, { gameId: MOCK_GAME_ID, playerId: MOCK_PLAYER_ID });

                expect(mockSocket.join).toHaveBeenCalledTimes(1);
                expect(mockSocket.join).toHaveBeenCalledWith(buildRoomName(SocketRooms.GameRoom, MOCK_GAME_ID));
            });

            it('should emit PlayerJoinedGameRoom with gameId, playerId, and socketId', async () => {
                await gateway.handleJoinGameRoom(mockSocket, { gameId: MOCK_GAME_ID, playerId: MOCK_PLAYER_ID });

                expect(mockEventEmitter.emitAsync).toHaveBeenCalledTimes(1);
                expect(mockEventEmitter.emitAsync).toHaveBeenCalledWith(DomainEvents.PlayerJoinedGameRoom, {
                    gameId: MOCK_GAME_ID,
                    playerId: MOCK_PLAYER_ID,
                    socketId: MOCK_SOCKET_ID,
                });
            });
        });

        describe('handleJoinChatRoom', () => {
            it('should join socket to the correct ChatRoom', async () => {
                await gateway.handleJoinChatRoom(mockSocket, { gameId: MOCK_GAME_ID });

                expect(mockSocket.join).toHaveBeenCalledTimes(1);
                expect(mockSocket.join).toHaveBeenCalledWith(buildRoomName(SocketRooms.ChatRoom, MOCK_GAME_ID));
            });

            it('should not leave any room when socket is not in another chat room', async () => {
                await gateway.handleJoinChatRoom(mockSocket, { gameId: MOCK_GAME_ID });

                expect(mockSocket.leave).not.toHaveBeenCalled();
            });

            it('should leave the previous chat room before joining a new one', async () => {
                const PREVIOUS_CHAT_ROOM = buildRoomName(SocketRooms.ChatRoom, 'old-game');
                (mockSocket as unknown as { rooms: Set<string> }).rooms = new Set([
                    MOCK_SOCKET_ID,
                    PREVIOUS_CHAT_ROOM,
                    buildRoomName(SocketRooms.GameRoom, 'old-game'),
                ]);

                await gateway.handleJoinChatRoom(mockSocket, { gameId: 'new-game' });

                expect(mockSocket.leave).toHaveBeenCalledTimes(1);
                expect(mockSocket.leave).toHaveBeenCalledWith(PREVIOUS_CHAT_ROOM);
                expect(mockSocket.join).toHaveBeenCalledWith(buildRoomName(SocketRooms.ChatRoom, 'new-game'));
            });
        });
    });

    describe('Event Emission Handlers', () => {
        describe('handlePlayerAttack', () => {
            it('should emit PlayerAttack with gameId, playerId and direction for an active game', () => {
                gateway.handlePlayerAttack({ gameId: MOCK_GAME_ID, playerId: MOCK_PLAYER_ID, direction: Direction.Left });

                expect(mockEventEmitter.emitAsync).toHaveBeenCalledWith(DomainEvents.PlayerAttack, {
                    gameId: MOCK_GAME_ID,
                    playerId: MOCK_PLAYER_ID,
                    direction: Direction.Left,
                });
            });

            it('should not emit PlayerAttack when the game is marked as finished', () => {
                gateway.handleGameOverEvent({ gameId: MOCK_GAME_ID });

                gateway.handlePlayerAttack({ gameId: MOCK_GAME_ID, playerId: MOCK_PLAYER_ID, direction: Direction.Right });

                expect(mockEventEmitter.emitAsync).not.toHaveBeenCalledWith(
                    DomainEvents.PlayerAttack,
                    expect.objectContaining({ gameId: MOCK_GAME_ID }),
                );
            });
        });

        describe('handleChoosePosture', () => {
            it('should emit ChoosePosture for an active game', () => {
                gateway.handleChoosePosture({ gameId: MOCK_GAME_ID, playerId: MOCK_PLAYER_ID, posture: CombatPosture.Offensive });

                expect(mockEventEmitter.emitAsync).toHaveBeenCalledWith(DomainEvents.ChoosePosture, {
                    gameId: MOCK_GAME_ID,
                    playerId: MOCK_PLAYER_ID,
                    posture: CombatPosture.Offensive,
                });
            });

            it('should not emit ChoosePosture when the game is marked as finished', () => {
                gateway.handleGameOverEvent({ gameId: MOCK_GAME_ID });

                gateway.handleChoosePosture({ gameId: MOCK_GAME_ID, playerId: MOCK_PLAYER_ID, posture: CombatPosture.Defensive });

                expect(mockEventEmitter.emitAsync).not.toHaveBeenCalledWith(
                    DomainEvents.ChoosePosture,
                    expect.objectContaining({ gameId: MOCK_GAME_ID }),
                );
            });
        });

        describe('handleAvatarTaken', () => {
            it('should emit AvatarTaken with the correct gameId and avatarIndex', () => {
                gateway.handleAvatarTaken(mockSocket, { gameId: MOCK_GAME_ID, avatarIndex: MOCK_AVATAR_INDEX });

                expect(mockEventEmitter.emitAsync).toHaveBeenCalledTimes(1);
                expect(mockEventEmitter.emitAsync).toHaveBeenCalledWith(DomainEvents.AvatarTaken, {
                    gameId: MOCK_GAME_ID,
                    avatarIndex: MOCK_AVATAR_INDEX,
                });
            });

            it('should not emit when the socket already holds a selection', () => {
                gateway.handleAvatarTaken(mockSocket, { gameId: MOCK_GAME_ID, avatarIndex: MOCK_AVATAR_INDEX });
                gateway.handleAvatarTaken(mockSocket, { gameId: MOCK_GAME_ID, avatarIndex: MOCK_AVATAR_INDEX_ALT });

                expect(mockEventEmitter.emitAsync).toHaveBeenCalledTimes(1);
                expect(mockEventEmitter.emitAsync).toHaveBeenCalledWith(DomainEvents.AvatarTaken, {
                    gameId: MOCK_GAME_ID,
                    avatarIndex: MOCK_AVATAR_INDEX,
                });
            });

            it('should not emit on an identical duplicate call for the same socket', () => {
                gateway.handleAvatarTaken(mockSocket, { gameId: MOCK_GAME_ID, avatarIndex: MOCK_AVATAR_INDEX });
                gateway.handleAvatarTaken(mockSocket, { gameId: MOCK_GAME_ID, avatarIndex: MOCK_AVATAR_INDEX });

                expect(mockEventEmitter.emitAsync).toHaveBeenCalledTimes(1);
            });
        });

        describe('handleAvatarReleased', () => {
            it('should emit AvatarReleased with the correct gameId and avatarIndex', () => {
                gateway.handleAvatarReleased(mockSocket, { gameId: MOCK_GAME_ID, avatarIndex: MOCK_AVATAR_INDEX });

                expect(mockEventEmitter.emitAsync).toHaveBeenCalledTimes(1);
                expect(mockEventEmitter.emitAsync).toHaveBeenCalledWith(DomainEvents.AvatarReleased, {
                    gameId: MOCK_GAME_ID,
                    avatarIndex: MOCK_AVATAR_INDEX,
                });
            });

            it('should remove the socket entry from the avatar map on release', () => {
                const data = { gameId: MOCK_GAME_ID, avatarIndex: MOCK_AVATAR_INDEX };
                gateway.handleAvatarTaken(mockSocket, data);

                gateway.handleAvatarReleased(mockSocket, data);

                expect(gateway['socketToAvatarMap'].has(MOCK_SOCKET_ID)).toBe(false);
            });
        });

        describe('handlePlayerKick', () => {
            it('should emit PlayerKick with gameId, kickedPlayerId, and requesterSocketId', () => {
                gateway.handlePlayerKick(mockSocket, { gameId: MOCK_GAME_ID, kickedPlayerId: MOCK_PLAYER_ID });

                expect(mockEventEmitter.emitAsync).toHaveBeenCalledTimes(1);
                expect(mockEventEmitter.emitAsync).toHaveBeenCalledWith(DomainEvents.PlayerKick, {
                    gameId: MOCK_GAME_ID,
                    kickedPlayerId: MOCK_PLAYER_ID,
                    requesterSocketId: MOCK_SOCKET_ID,
                });
            });
        });

        describe('handleSendMessage', () => {
            it('should emit MessageSent with message, gameId, and socketId', () => {
                const MOCK_MESSAGE = 'Hello!';
                gateway.handleSendMessage(mockSocket, { message: MOCK_MESSAGE, gameId: MOCK_GAME_ID });

                expect(mockEventEmitter.emitAsync).toHaveBeenCalledTimes(1);
                expect(mockEventEmitter.emitAsync).toHaveBeenCalledWith(DomainEvents.MessageSent, {
                    message: MOCK_MESSAGE,
                    gameId: MOCK_GAME_ID,
                    socketId: MOCK_SOCKET_ID,
                });
            });
        });
    });

    describe('handleDisconnect', () => {
        it('should emit PlayerSocketDisconnected with the socket ID', () => {
            gateway.handleDisconnect(mockSocket);

            expect(mockEventEmitter.emitAsync).toHaveBeenCalledWith(DomainEvents.PlayerSocketDisconnected, {
                socketId: MOCK_SOCKET_ID,
            });
        });

        it('should emit AvatarReleased before PlayerSocketDisconnected when the socket holds a selection', () => {
            gateway.handleAvatarTaken(mockSocket, { gameId: MOCK_GAME_ID, avatarIndex: MOCK_AVATAR_INDEX });

            gateway.handleDisconnect(mockSocket);

            const calls = (mockEventEmitter.emitAsync as jest.Mock).mock.calls.map((c) => c[0]);
            const avatarReleasedIndex = calls.lastIndexOf(DomainEvents.AvatarReleased);
            const disconnectedIndex = calls.lastIndexOf(DomainEvents.PlayerSocketDisconnected);
            expect(avatarReleasedIndex).toBeLessThan(disconnectedIndex);
        });

        it('should not emit AvatarReleased when the socket has no avatar selection', () => {
            gateway.handleDisconnect(mockSocket);

            expect(mockEventEmitter.emitAsync).not.toHaveBeenCalledWith(DomainEvents.AvatarReleased, expect.anything());
        });

        it('should remove the avatar map entry after disconnect', () => {
            gateway.handleAvatarTaken(mockSocket, { gameId: MOCK_GAME_ID, avatarIndex: MOCK_AVATAR_INDEX });

            gateway.handleDisconnect(mockSocket);

            expect(gateway['socketToAvatarMap'].has(MOCK_SOCKET_ID)).toBe(false);
        });
    });

    describe('onModuleDestroy', () => {
        it('should close the server without error', async () => {
            (mockServer.close as unknown as jest.Mock<void, [(err?: Error) => void]>) = jest.fn((cb: (err?: Error) => void) => {
                cb();
            });

            await expect(gateway.onModuleDestroy()).resolves.toBeUndefined();
            expect(mockServer.close).toHaveBeenCalledTimes(1);
        });

        it('should reject when the server close callback receives an error', async () => {
            const CLOSE_ERROR = new Error('Server close failed');
            (mockServer.close as unknown as jest.Mock<void, [(err?: Error) => void]>) = jest.fn((cb: (err?: Error) => void) => {
                cb(CLOSE_ERROR);
            });

            await expect(gateway.onModuleDestroy()).rejects.toEqual(CLOSE_ERROR);
        });

        it('should resolve immediately when the server is not initialised', async () => {
            gateway['server'] = null as unknown as Server;

            await expect(gateway.onModuleDestroy()).resolves.toBeUndefined();
            expect(mockServer.close).not.toHaveBeenCalled();
        });
    });
});
