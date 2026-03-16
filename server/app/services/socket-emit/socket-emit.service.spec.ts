/**
 * TEST STRATEGY
 * Verifies that SocketEmitService targets the correct rooms and emits the
 * correct events and payloads for each method. GeneralGateway is mocked to
 * provide a controlled Server instance. A shared expectRoomEmission helper
 * centralizes room/event/payload assertions across all describe blocks.
 *
 * EDGE CASES:
 * - emitClosedGameRoom with a missing socket: the method must still emit and
 *   remove rooms even when the socket ID is not found in server.sockets.sockets
 *   — i.e. absence of the socket must not abort the cleanup.
 * - emitReceivedMessage with undefined senderSocketId: the guard must suppress
 *   emission entirely rather than broadcasting to all room members or calling
 *   .except(undefined), which would produce incorrect behavior.
 *
 * AI USAGE DECLARATION:
 * - Header comments
 */
import { GameTestHelper } from '@app/game.test-helper';
import { GeneralGateway } from '@app/gateways/general/general.gateway';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { SocketRooms } from '@common/enum/rooms.enum';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { Test, TestingModule } from '@nestjs/testing';
import { Server, Socket } from 'socket.io';

const VALID_AVATAR_INDEX = 4;

describe('SocketEmitService', () => {
    let service: SocketEmitService;
    let mockServer: jest.Mocked<Server>;
    let mockSocket: jest.Mocked<Socket>;
    const DEFAULT_GAME_ID = 'game-1';
    const DEFAULT_SOCKET_ID = 'socket-1';

    const expectRoomEmission = (room: string, event: SocketEvents, payload?: unknown, exceptSocketId?: string): void => {
        expect(mockServer.to).toHaveBeenCalledWith(room);
        if (exceptSocketId) {
            expect(mockServer.except).toHaveBeenCalledWith(exceptSocketId);
        }
        if (typeof payload === 'undefined') {
            expect(mockServer.emit).toHaveBeenCalledWith(event);
            return;
        }

        expect(mockServer.emit).toHaveBeenCalledWith(event, payload);
    };

    beforeEach(async () => {
        mockSocket = {
            emit: jest.fn(),
            rooms: new Set([
                'valid-socket-id',
                `${SocketRooms.GameLobbyRoom}${DEFAULT_GAME_ID}`,
                `${SocketRooms.GameRoom}${DEFAULT_GAME_ID}`,
                `${SocketRooms.ChatRoom}${DEFAULT_GAME_ID}`,
            ]),
        } as unknown as jest.Mocked<Socket>;

        mockServer = {
            to: jest.fn().mockReturnThis(),
            in: jest.fn().mockReturnThis(),
            except: jest.fn().mockReturnThis(),
            emit: jest.fn(),
            socketsLeave: jest.fn(),
            sockets: {
                sockets: new Map([['valid-socket-id', mockSocket]]),
            },
        } as unknown as jest.Mocked<Server>;

        const mockGeneralGateway = {
            getServer: jest.fn().mockReturnValue(mockServer),
            getSocketById: jest.fn().mockImplementation((id: string) => mockServer.sockets.sockets.get(id)),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                SocketEmitService,
                {
                    provide: GeneralGateway,
                    useValue: mockGeneralGateway,
                },
            ],
        }).compile();

        service = module.get<SocketEmitService>(SocketEmitService);

        jest.clearAllMocks();
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('Room broadcast methods', () => {
        describe('emitGameMapUpdate', () => {
            it('should emit GameMapUpdated event to GameMapRoom', () => {
                service.emitGameMapUpdate();

                expectRoomEmission(SocketRooms.GameMapRoom, SocketEvents.GameMapUpdated);
            });
        });

        describe('emitAvailableGamesUpdate', () => {
            it('should emit AvailableGamesUpdated event to AvailableGamesRoom', () => {
                service.emitAvailableGamesUpdate();

                expectRoomEmission(SocketRooms.AvailableGamesRoom, SocketEvents.AvailableGamesUpdated);
            });
        });
    });

    describe('emitUpdateGame', () => {
        it('should emit GameStateChanged to lobby for game ID', () => {
            const payload = {
                game: GameTestHelper.mockGame,
            };

            service.emitUpdateGame(payload);

            expectRoomEmission(`${SocketRooms.GameLobbyRoom}${GameTestHelper.mockGame.id}`, SocketEvents.GameStateChanged, payload);
        });
    });

    describe('emitLobbyNotification', () => {
        it('should emit LobbyNotification to the lobby room', () => {
            const payload = { message: 'Player kicked' };

            service.emitLobbyNotification(DEFAULT_GAME_ID, payload);

            expectRoomEmission(`${SocketRooms.GameLobbyRoom}${DEFAULT_GAME_ID}`, SocketEvents.LobbyNotification, payload);
        });

        it('should emit LobbyNotification excluding a socket when provided', () => {
            const payload = { message: 'Player kicked' };
            const excludedSocketId = 'socket-2';

            service.emitLobbyNotification(DEFAULT_GAME_ID, payload, excludedSocketId);

            expectRoomEmission(`${SocketRooms.GameLobbyRoom}${DEFAULT_GAME_ID}`, SocketEvents.LobbyNotification, payload, excludedSocketId);
        });
    });

    describe('emitPlayerJoined', () => {
        it('should emit PlayerJoined to game room', () => {
            const payload = {
                player: GameTestHelper.mockPlayerInfo,
            };

            service.emitPlayerJoined(DEFAULT_GAME_ID, payload);

            expectRoomEmission(`${SocketRooms.GameRoom}${DEFAULT_GAME_ID}`, SocketEvents.PlayerJoined, payload);
        });
    });

    describe('emitTakenAvatars', () => {
        it('should emit TakenAvatars to socket', () => {
            const payload = { takenAvatars: [0, 2, VALID_AVATAR_INDEX] };

            service.emitTakenAvatars(DEFAULT_SOCKET_ID, payload);

            expectRoomEmission(DEFAULT_SOCKET_ID, SocketEvents.TakenAvatars, payload);
        });
    });

    describe('emitAvatarTaken', () => {
        it('should emit AvatarTaken event to game lobby', () => {
            const payload = { avatarIndex: 0 };

            service.emitAvatarTaken(DEFAULT_GAME_ID, payload);

            expectRoomEmission(`${SocketRooms.GameLobbyRoom}${DEFAULT_GAME_ID}`, SocketEvents.AvatarTaken, payload);
        });
    });

    describe('emitAvatarReleased', () => {
        it('should emit AvatarReleased event to game lobby', () => {
            const payload = { avatarIndex: 0 };

            service.emitAvatarReleased(DEFAULT_GAME_ID, payload);

            expectRoomEmission(`${SocketRooms.GameLobbyRoom}${DEFAULT_GAME_ID}`, SocketEvents.AvatarReleased, payload);
        });
    });

    describe('emitPlayerDisconnected', () => {
        it('should emit PlayerDisconnected event to game room', () => {
            service.emitPlayerDisconnected(DEFAULT_GAME_ID);

            expectRoomEmission(`${SocketRooms.GameRoom}${DEFAULT_GAME_ID}`, SocketEvents.PlayerDisconnected);
        });
    });

    describe('emitPlayerTeleported', () => {
        it('should emit PlayerTeleported to game room', () => {
            const payload = { players: GameTestHelper.mockGame.players, moves: [{ x: 1, y: 1 }], teleportedPlayerId: 'player-id' };

            service.emitPlayerTeleported(DEFAULT_GAME_ID, payload);

            expectRoomEmission(`${SocketRooms.GameRoom}${DEFAULT_GAME_ID}`, SocketEvents.PlayerTeleported, payload);
        });
    });

    describe('emitClosedGameRoom', () => {
        it('should emit ClosedGameRoom and leave game rooms when socket exists', () => {
            const socketId = 'valid-socket-id';
            const payload = { reason: 'Game was cancelled' };

            const result = service.emitClosedGameRoom(socketId, DEFAULT_GAME_ID, payload);

            expect(result).toBe(true);
            expectRoomEmission(socketId, SocketEvents.ClosedGameRoom, payload);
            expect(mockServer.in).toHaveBeenCalledWith(socketId);
            expect(mockServer.socketsLeave).toHaveBeenCalledWith(`${SocketRooms.GameRoom}${DEFAULT_GAME_ID}`);
            expect(mockServer.socketsLeave).toHaveBeenCalledWith(`${SocketRooms.GameLobbyRoom}${DEFAULT_GAME_ID}`);
            expect(mockServer.socketsLeave).toHaveBeenCalledWith(`${SocketRooms.ChatRoom}${DEFAULT_GAME_ID}`);
        });

        it.each([
            { socketId: 'invalid-socket-id', reason: 'Game was cancelled' },
            { socketId: 'non-existent-1', reason: 'Host left' },
            { socketId: 'missing-socket-2', reason: 'Server error' },
        ])('should still emit and leave rooms when socket missing for %o', ({ socketId, reason }) => {
            const payload = { reason };

            const result = service.emitClosedGameRoom(socketId, DEFAULT_GAME_ID, payload);

            expect(result).toBe(true);
            expectRoomEmission(socketId, SocketEvents.ClosedGameRoom, payload);
            expect(mockServer.in).toHaveBeenCalledWith(socketId);
            expect(mockServer.socketsLeave).toHaveBeenCalledWith(`${SocketRooms.GameRoom}${DEFAULT_GAME_ID}`);
            expect(mockServer.socketsLeave).toHaveBeenCalledWith(`${SocketRooms.GameLobbyRoom}${DEFAULT_GAME_ID}`);
            expect(mockServer.socketsLeave).toHaveBeenCalledWith(`${SocketRooms.ChatRoom}${DEFAULT_GAME_ID}`);
        });
    });

    describe('emitClosedGameRoomToLobby', () => {
        it('should emit ClosedGameRoom to lobby room and make all sockets leave it', () => {
            const payload = { reason: 'Game was cancelled' };

            service.emitClosedGameRoomToLobby(DEFAULT_GAME_ID, payload);

            expectRoomEmission(`${SocketRooms.GameLobbyRoom}${DEFAULT_GAME_ID}`, SocketEvents.ClosedGameRoom, payload);
            expect(mockServer.in).toHaveBeenCalledWith(`${SocketRooms.GameLobbyRoom}${DEFAULT_GAME_ID}`);
            expect(mockServer.socketsLeave).toHaveBeenCalledWith(`${SocketRooms.GameLobbyRoom}${DEFAULT_GAME_ID}`);
        });
    });

    describe('emitReceivedMessage', () => {
        it('should emit MessageReceived to chat room excluding sender', () => {
            const payload = { message: 'Hi', senderName: 'Player1', time: '2026-03-05T12:00:00.000Z' };
            const senderSocketId = '123';

            service.emitReceivedMessage(DEFAULT_GAME_ID, payload, senderSocketId);

            expectRoomEmission(`${SocketRooms.ChatRoom}${DEFAULT_GAME_ID}`, SocketEvents.MessageReceived, payload, senderSocketId);
        });

        it('should not emit when senderSocketId is undefined (unregistered player guard)', () => {
            const payload = { message: 'Hi', senderName: 'Player1', time: '2026-03-05T12:00:00.000Z' };

            service.emitReceivedMessage(DEFAULT_GAME_ID, payload);

            expect(mockServer.to).not.toHaveBeenCalled();
            expect(mockServer.emit).not.toHaveBeenCalled();
        });
    });
});
