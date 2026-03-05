/**
 * TEST STRATEGY
 * Stateless logic verification
 *
 * EDGE CASES:
 * - emitClosedGameRoom: Socket may not exist in server.sockets.sockets
 * - All emit methods: Verify correct room targeting and event payloads with various IDs
 * - roomName integration: Ensure proper room name construction with GeneralGateway.roomName()
 * - Multiple avatar indexes
 */

import { Test, TestingModule } from '@nestjs/testing';
import { SocketEmitService } from './socket-emit.service';
import { GeneralGateway } from '@app/gateways/general/general.gateway';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { SocketRooms } from '@common/enum/rooms.enum';
import { Server, Socket } from 'socket.io';
import { GameTestHelper } from '@common/game.test-helper';

describe('SocketEmitService', () => {
    let service: SocketEmitService;
    let mockServer: jest.Mocked<Server>;
    let mockSocket: jest.Mocked<Socket>;
    let generalGateway: jest.Mocked<GeneralGateway>;

    beforeEach(async () => {
        mockSocket = {
            emit: jest.fn(),
            disconnect: jest.fn(),
        } as unknown as jest.Mocked<Socket>;

        mockServer = {
            to: jest.fn().mockReturnThis(),
            emit: jest.fn(),
            sockets: {
                sockets: new Map([['valid-socket-id', mockSocket]]),
            },
        } as unknown as jest.Mocked<Server>;

        const mockGeneralGateway = {
            getServer: jest.fn().mockReturnValue(mockServer),
            roomName: jest.fn((roomType: string, id: string) => `${roomType}-${id}`),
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
        generalGateway = module.get(GeneralGateway) as jest.Mocked<GeneralGateway>;

        jest.clearAllMocks();
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('Room broadcast methods', () => {
        describe('emitGameMapUpdate', () => {
            it('should emit GameMapUpdated event to GameMapRoom', () => {
                service.emitGameMapUpdate();

                expect(mockServer.to).toHaveBeenCalledWith(SocketRooms.GameMapRoom);
                expect(mockServer.emit).toHaveBeenCalledWith(SocketEvents.GameMapUpdated);
            });
        });

        describe('emitAvailableGamesUpdate', () => {
            it('should emit AvailableGamesUpdated event to AvailableGamesRoom', () => {
                service.emitAvailableGamesUpdate();

                expect(mockServer.to).toHaveBeenCalledWith(SocketRooms.AvailableGamesRoom);
                expect(mockServer.emit).toHaveBeenCalledWith(SocketEvents.AvailableGamesUpdated);
            });
        });
    });

    describe('emitUpdateGame', () => {
        it('should emit GameStateChanged to lobby for game ID', () => {
            const payload = {
                game: GameTestHelper.mockGame,
            };

            service.emitUpdateGame(payload);

            expect(generalGateway.roomName).toHaveBeenCalledWith(SocketRooms.GameLobbyRoom, GameTestHelper.mockGame.id);
            expect(mockServer.to).toHaveBeenCalledWith(`${SocketRooms.GameLobbyRoom}-${GameTestHelper.mockGame.id}`);
            expect(mockServer.emit).toHaveBeenCalledWith(SocketEvents.GameStateChanged, payload);
        });
    });

    describe('emitPlayerJoined', () => {
        it('should emit PlayerJoined to game room', () => {
            const gameId = 'game-1';
            const payload = {
                player: GameTestHelper.mockPlayerInfo,
            };

            service.emitPlayerJoined(gameId, payload);

            expect(generalGateway.roomName).toHaveBeenCalledWith(SocketRooms.GameRoom, gameId);
            expect(mockServer.to).toHaveBeenCalledWith(`${SocketRooms.GameRoom}-${gameId}`);
            expect(mockServer.emit).toHaveBeenCalledWith(SocketEvents.PlayerJoined, payload);
        });
    });

    describe('emitTakenAvatars', () => {
        it('should emit TakenAvatars to socket', () => {
            const socketId = 'socket-1';
            // eslint-disable-next-line @typescript-eslint/no-magic-numbers -- Ignored since we just want to test with multiple avatar indexes
            const payload = { takenAvatars: [0, 2, 4] };

            service.emitTakenAvatars(socketId, payload);

            expect(mockServer.to).toHaveBeenCalledWith(socketId);
            expect(mockServer.emit).toHaveBeenCalledWith(SocketEvents.TakenAvatars, payload);
        });
    });

    describe('emitAvatarTaken', () => {
        it('should emit AvatarTaken event to game lobby', () => {
            const gameId = 'game-1';
            const payload = { avatarIndex: 0 };

            service.emitAvatarTaken(gameId, payload);

            expect(generalGateway.roomName).toHaveBeenCalledWith(SocketRooms.GameLobbyRoom, gameId);
            expect(mockServer.to).toHaveBeenCalledWith(`${SocketRooms.GameLobbyRoom}-${gameId}`);
            expect(mockServer.emit).toHaveBeenCalledWith(SocketEvents.AvatarTaken, payload);
        });
    });

    describe('emitAvatarReleased', () => {
        it('should emit AvatarReleased event to game lobby', () => {
            const gameId = 'game-1';
            const payload = { avatarIndex: 0 };

            service.emitAvatarReleased(gameId, payload);

            expect(generalGateway.roomName).toHaveBeenCalledWith(SocketRooms.GameLobbyRoom, gameId);
            expect(mockServer.to).toHaveBeenCalledWith(`${SocketRooms.GameLobbyRoom}-${gameId}`);
            expect(mockServer.emit).toHaveBeenCalledWith(SocketEvents.AvatarReleased, payload);
        });
    });

    describe('emitPlayerDisconnected', () => {
        it('should emit PlayerDisconnected event to game room', () => {
            const gameId = 'game-1';
            const payload = { playerId: 'player-1' };

            service.emitPlayerDisconnected(gameId, payload);

            expect(generalGateway.roomName).toHaveBeenCalledWith(SocketRooms.GameRoom, gameId);
            expect(mockServer.to).toHaveBeenCalledWith(`${SocketRooms.GameRoom}-${gameId}`);
            expect(mockServer.emit).toHaveBeenCalledWith(SocketEvents.PlayerDisconnected, payload);
        });
    });

    describe('emitClosedGameRoom', () => {
        it('should emit ClosedGameRoom and disconnect when socket exists', () => {
            const socketId = 'valid-socket-id';
            const payload = { reason: 'Game was cancelled' };

            const result = service.emitClosedGameRoom(socketId, payload);

            expect(result).toBe(true);
            expect(mockSocket.emit).toHaveBeenCalledWith(SocketEvents.ClosedGameRoom, payload);
            expect(mockSocket.disconnect).toHaveBeenCalledWith(true);
        });

        it.each([
            { socketId: 'invalid-socket-id', reason: 'Game was cancelled' },
            { socketId: 'non-existent-1', reason: 'Host left' },
            { socketId: 'missing-socket-2', reason: 'Server error' },
        ])('should return false and not emit when socket missing for %o', ({ socketId, reason }) => {
            const payload = { reason };

            const result = service.emitClosedGameRoom(socketId, payload);

            expect(result).toBe(false);
            expect(mockSocket.emit).not.toHaveBeenCalled();
            expect(mockSocket.disconnect).not.toHaveBeenCalled();
        });
    });

    describe('emitReceivedMessage', () => {
        it('should emit MessageReceived to chat room', () => {
            const gameId = 'game-1';
            const payload = { message: 'Hi', senderName: 'Player1', time: '2026-03-05T12:00:00.000Z' };

            service.emitReceivedMessage(gameId, payload);

            expect(generalGateway.roomName).toHaveBeenCalledWith(SocketRooms.ChatRoom, gameId);
            expect(mockServer.to).toHaveBeenCalledWith(`${SocketRooms.ChatRoom}-${gameId}`);
            expect(mockServer.emit).toHaveBeenCalledWith(SocketEvents.MessageReceived, payload);
        });
    });
});
