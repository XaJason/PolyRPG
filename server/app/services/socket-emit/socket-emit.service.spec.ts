/**
 * TESTING STRATEGY (SPRINT 2)
 * Verifies SocketEmitService logic in isolation: correct room targeting and event/payload
 * emission for available-game broadcasts, lobby-room notifications, player-joined and
 * player-disconnected signals, avatar-taken and avatar-released updates, taken-avatar
 * snapshots sent directly to a joining socket, closed-game-room notifications to the lobby,
 * individual socket eviction with room cleanup, and socket-room removal.
 * GeneralGateway is mocked to supply a controlled Server double so no real Socket.IO
 * infrastructure is needed and all server method calls can be asserted in isolation.
 *
 * Sprint 1 covered: GameMapUpdated
 * Sprint 2 adds: AvailableGamesUpdated, GameStateChanged,
 * LobbyNotification, PlayerJoined, TakenAvatars, AvatarTaken, AvatarReleased,
 * PlayerDisconnected, PlayerTeleported, ClosedGameRoom (single socket +
 * missing socket), ClosedGameRoomToLobby, MessageReceived (with and without
 * sender guard), removeSocketFromGameRooms (player leaves waiting view, all
 * three game rooms vacated for that socket).
 * Sprint 3 adds: combat-specific emission checks for CombatInitialized,
 * CombatInfo, CombatCountdownInfo, CombatEnded, and CombatFinalResults.
 *
 * EDGE CASES:
 * - emitClosedGameRoom with a missing socket: room cleanup and emission must still complete
 *   so the server state stays consistent even when the socket has already disconnected.
 * - emitReceivedMessage without senderSocketId: the guard must suppress emission entirely
 *   to prevent broadcasting to an unauthenticated sender.
 *
 * AI USAGE DECLARATION:
 * - Header comments
 * - Tests
 */

import { Test, TestingModule } from '@nestjs/testing';

import { SocketRooms } from '@app/enum/rooms.enum';
import { GameTestHelper } from '@app/game.test-helper';
import { GeneralGateway } from '@app/gateways/general/general.gateway';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { CombatInfoPayload, CombatInitializedPayload } from '@common/interface/socket-emit-payloads.interface';
import { Server, Socket } from 'socket.io';

const DEFAULT_GAME_ID = 'game-1';
const DEFAULT_SOCKET_ID = 'socket-1';
const VALID_SOCKET_ID = 'valid-socket-id';
const EXCLUDED_SOCKET_ID = 'socket-2';
const SENDER_SOCKET_ID = '123';
const INVALID_SOCKET_ID_1 = 'invalid-socket-id';
const INVALID_SOCKET_ID_2 = 'non-existent-1';
const INVALID_SOCKET_ID_3 = 'missing-socket-2';
const VALID_AVATAR_INDEX = 4;
const ZERO_AVATAR_INDEX = 0;

describe('SocketEmitService', () => {
    let service: SocketEmitService;
    let mockServer: jest.Mocked<Server>;
    let mockSocket: jest.Mocked<Socket>;

    const expectRoomEmission = (room: string, event: SocketEvents, payload?: unknown, exceptSocketId?: string): void => {
        expect(mockServer.to).toHaveBeenCalledWith(room);
        if (exceptSocketId) {
            expect(mockServer.except).toHaveBeenCalledWith(exceptSocketId);
        }
        if (payload === undefined) {
            expect(mockServer.emit).toHaveBeenCalledWith(event);
            return;
        }
        expect(mockServer.emit).toHaveBeenCalledWith(event, payload);
    };

    beforeEach(async () => {
        mockSocket = {
            emit: jest.fn(),
            rooms: new Set([
                VALID_SOCKET_ID,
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
                sockets: new Map([[VALID_SOCKET_ID, mockSocket]]),
            },
        } as unknown as jest.Mocked<Server>;

        const mockGeneralGateway = {
            getServer: jest.fn().mockReturnValue(mockServer),
            getSocketById: jest.fn().mockImplementation((id: string) => mockServer.sockets.sockets.get(id)),
        };

        const module: TestingModule = await Test.createTestingModule({
            providers: [SocketEmitService, { provide: GeneralGateway, useValue: mockGeneralGateway }],
        }).compile();

        service = module.get<SocketEmitService>(SocketEmitService);
    });

    afterEach(() => jest.resetAllMocks());

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('Room broadcast methods', () => {
        describe('emitGameMapUpdate', () => {
            it('emits GameMapUpdated event to GameMapRoom', () => {
                service.emitGameMapUpdate();

                expectRoomEmission(SocketRooms.GameMapRoom, SocketEvents.GameMapUpdated);
            });
        });

        describe('emitAvailableGamesUpdate', () => {
            it('emits AvailableGamesUpdated event to AvailableGamesRoom', () => {
                service.emitAvailableGamesUpdate();

                expectRoomEmission(SocketRooms.AvailableGamesRoom, SocketEvents.AvailableGamesUpdated);
            });
        });
    });

    describe('emitUpdateGame', () => {
        it('emits GameStateChanged to the lobby room for the given game ID', () => {
            const payload = { game: GameTestHelper.mockGame };

            service.emitUpdateGame(payload);

            expectRoomEmission(`${SocketRooms.GameLobbyRoom}${GameTestHelper.mockGame.id}`, SocketEvents.GameStateChanged, payload);
        });
    });

    describe('emitLobbyNotification', () => {
        it('emits LobbyNotification to the lobby room', () => {
            const payload = { message: 'Player kicked' };

            service.emitLobbyNotification(DEFAULT_GAME_ID, payload);

            expectRoomEmission(`${SocketRooms.GameLobbyRoom}${DEFAULT_GAME_ID}`, SocketEvents.LobbyNotification, payload);
        });

        it('emits LobbyNotification excluding a socket when an excluded socket ID is provided', () => {
            const payload = { message: 'Player kicked' };

            service.emitLobbyNotification(DEFAULT_GAME_ID, payload, EXCLUDED_SOCKET_ID);

            expectRoomEmission(`${SocketRooms.GameLobbyRoom}${DEFAULT_GAME_ID}`, SocketEvents.LobbyNotification, payload, EXCLUDED_SOCKET_ID);
        });
    });

    describe('emitPlayerJoined', () => {
        it('emits PlayerJoined to the game room', () => {
            const payload = { player: GameTestHelper.mockPlayerInfo };

            service.emitPlayerJoined(DEFAULT_GAME_ID, payload);

            expectRoomEmission(`${SocketRooms.GameRoom}${DEFAULT_GAME_ID}`, SocketEvents.PlayerJoined, payload);
        });
    });

    describe('emitTakenAvatars', () => {
        it('emits TakenAvatars directly to the requesting socket', () => {
            const payload = { takenAvatars: [ZERO_AVATAR_INDEX, 2, VALID_AVATAR_INDEX] };

            service.emitTakenAvatars(DEFAULT_SOCKET_ID, payload);

            expectRoomEmission(DEFAULT_SOCKET_ID, SocketEvents.TakenAvatars, payload);
        });
    });

    describe('emitAvatarTaken', () => {
        it('emits AvatarTaken to the game lobby room', () => {
            const payload = { avatarIndex: ZERO_AVATAR_INDEX };

            service.emitAvatarTaken(DEFAULT_GAME_ID, payload);

            expectRoomEmission(`${SocketRooms.GameLobbyRoom}${DEFAULT_GAME_ID}`, SocketEvents.AvatarTaken, payload);
        });
    });

    describe('emitAvatarReleased', () => {
        it('emits AvatarReleased to the game lobby room', () => {
            const payload = { avatarIndex: ZERO_AVATAR_INDEX };

            service.emitAvatarReleased(DEFAULT_GAME_ID, payload);

            expectRoomEmission(`${SocketRooms.GameLobbyRoom}${DEFAULT_GAME_ID}`, SocketEvents.AvatarReleased, payload);
        });
    });

    describe('emitPlayerDisconnected', () => {
        it('emits PlayerDisconnected to the game room', () => {
            service.emitPlayerDisconnected(DEFAULT_GAME_ID);

            expectRoomEmission(`${SocketRooms.GameRoom}${DEFAULT_GAME_ID}`, SocketEvents.PlayerDisconnected);
        });
    });

    describe('emitPlayerTeleported', () => {
        it('emits PlayerTeleported to the game room', () => {
            const payload = { players: GameTestHelper.mockGame.players, moves: [{ x: 1, y: 1 }], teleportedPlayerId: 'player-id' };

            service.emitPlayerTeleported(DEFAULT_GAME_ID, payload);

            expectRoomEmission(`${SocketRooms.GameRoom}${DEFAULT_GAME_ID}`, SocketEvents.PlayerTeleported, payload);
        });
    });

    describe('combat emission methods', () => {
        it('emits CombatInitialized to the game room', () => {
            const payload: CombatInitializedPayload = {
                playersInCombat: [GameTestHelper.mockHostPlayer, GameTestHelper.mockPlayer],
            };

            service.emitCombatInitialized(DEFAULT_GAME_ID, payload);

            expectRoomEmission(`${SocketRooms.GameRoom}${DEFAULT_GAME_ID}`, SocketEvents.CombatInitialized, payload);
        });

        it('emits CombatInfo to the game room', () => {
            const payload: CombatInfoPayload = {
                combatInfo: [
                    {
                        player: GameTestHelper.mockHostPlayer,
                        round: 1,
                        attackDieValue: 3,
                        defenseDieValue: 2,
                        attackPostureBonus: 2,
                        defensePostureBonus: 0,
                        iceMalus: 0,
                        damageDealt: 2,
                    },
                    {
                        player: GameTestHelper.mockPlayer,
                        round: 1,
                        attackDieValue: 1,
                        defenseDieValue: 4,
                        attackPostureBonus: 0,
                        defensePostureBonus: 2,
                        iceMalus: 0,
                        damageDealt: 0,
                    },
                ],
                players: [GameTestHelper.mockHostPlayer, GameTestHelper.mockPlayer],
            };

            service.emitCombatInfo(DEFAULT_GAME_ID, payload);

            expectRoomEmission(`${SocketRooms.GameRoom}${DEFAULT_GAME_ID}`, SocketEvents.CombatInfo, payload);
        });

        it('emits CombatCountdownInfo to each provided socket id', () => {
            const payload = { countdown: 4 };

            service.emitCombatCountdownInfo([VALID_SOCKET_ID, EXCLUDED_SOCKET_ID], payload);

            expect(mockServer.to).toHaveBeenCalledWith(VALID_SOCKET_ID);
            expect(mockServer.to).toHaveBeenCalledWith(EXCLUDED_SOCKET_ID);
            expect(mockServer.emit).toHaveBeenCalledWith(SocketEvents.CombatCountdownInfo, payload);
            expect(mockServer.emit).toHaveBeenCalledTimes(2);
        });

        it('emits CombatEnded to the game room', () => {
            service.emitCombatEnded(DEFAULT_GAME_ID);

            expectRoomEmission(`${SocketRooms.GameRoom}${DEFAULT_GAME_ID}`, SocketEvents.CombatEnded);
        });

        it('emits CombatFinalResults to the winner or loser socket', () => {
            const payload = { message: 'Victoire!' };

            service.emitCombatFinalResults(VALID_SOCKET_ID, payload);

            expectRoomEmission(VALID_SOCKET_ID, SocketEvents.CombatFinalResults, payload);
        });
    });

    describe('emitClosedGameRoom', () => {
        it('emits ClosedGameRoom and removes the socket from all game rooms when the socket exists', () => {
            const payload = { reason: 'Game was cancelled' };

            const result = service.emitClosedGameRoom(VALID_SOCKET_ID, DEFAULT_GAME_ID, payload);

            expect(result).toBe(true);
            expectRoomEmission(VALID_SOCKET_ID, SocketEvents.ClosedGameRoom, payload);
            expect(mockServer.in).toHaveBeenCalledWith(VALID_SOCKET_ID);
            expect(mockServer.socketsLeave).toHaveBeenCalledWith(`${SocketRooms.GameRoom}${DEFAULT_GAME_ID}`);
            expect(mockServer.socketsLeave).toHaveBeenCalledWith(`${SocketRooms.GameLobbyRoom}${DEFAULT_GAME_ID}`);
            expect(mockServer.socketsLeave).toHaveBeenCalledWith(`${SocketRooms.ChatRoom}${DEFAULT_GAME_ID}`);
        });

        it.each([
            { socketId: INVALID_SOCKET_ID_1, reason: 'Game was cancelled' },
            { socketId: INVALID_SOCKET_ID_2, reason: 'Host left' },
            { socketId: INVALID_SOCKET_ID_3, reason: 'Server error' },
        ])('still emits and removes rooms even when the socket is not found ($socketId)', ({ socketId, reason }) => {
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
        it('emits ClosedGameRoom to the lobby room and evicts all sockets from that room', () => {
            const payload = { reason: 'Game was cancelled' };

            service.emitClosedGameRoomToLobby(DEFAULT_GAME_ID, payload);

            expectRoomEmission(`${SocketRooms.GameLobbyRoom}${DEFAULT_GAME_ID}`, SocketEvents.ClosedGameRoom, payload);
            expect(mockServer.in).toHaveBeenCalledWith(`${SocketRooms.GameLobbyRoom}${DEFAULT_GAME_ID}`);
            expect(mockServer.socketsLeave).toHaveBeenCalledWith(`${SocketRooms.GameLobbyRoom}${DEFAULT_GAME_ID}`);
        });
    });

    describe('emitReceivedMessage', () => {
        it('emits MessageReceived to the chat room excluding the sender socket', () => {
            const payload = { message: 'Hi', senderName: 'Player1', time: '2026-03-05T12:00:00.000Z' };

            service.emitReceivedMessage(DEFAULT_GAME_ID, payload, SENDER_SOCKET_ID);

            expectRoomEmission(`${SocketRooms.ChatRoom}${DEFAULT_GAME_ID}`, SocketEvents.MessageReceived, payload, SENDER_SOCKET_ID);
        });

        it('does not emit when senderSocketId is undefined', () => {
            const payload = { message: 'Hi', senderName: 'Player1', time: '2026-03-05T12:00:00.000Z' };

            service.emitReceivedMessage(DEFAULT_GAME_ID, payload);

            expect(mockServer.to).toHaveBeenCalledTimes(0);
            expect(mockServer.emit).toHaveBeenCalledTimes(0);
        });
    });

    describe('removeSocketFromGameRooms', () => {
        it('removes the socket from the GameRoom for the given game', () => {
            service.removeSocketFromGameRooms(DEFAULT_SOCKET_ID, DEFAULT_GAME_ID);

            expect(mockServer.in).toHaveBeenCalledWith(DEFAULT_SOCKET_ID);
            expect(mockServer.socketsLeave).toHaveBeenCalledWith(`${SocketRooms.GameRoom}${DEFAULT_GAME_ID}`);
        });

        it('removes the socket from the GameLobbyRoom for the given game', () => {
            service.removeSocketFromGameRooms(DEFAULT_SOCKET_ID, DEFAULT_GAME_ID);

            expect(mockServer.in).toHaveBeenCalledWith(DEFAULT_SOCKET_ID);
            expect(mockServer.socketsLeave).toHaveBeenCalledWith(`${SocketRooms.GameLobbyRoom}${DEFAULT_GAME_ID}`);
        });

        it('removes the socket from the ChatRoom for the given game', () => {
            service.removeSocketFromGameRooms(DEFAULT_SOCKET_ID, DEFAULT_GAME_ID);

            expect(mockServer.in).toHaveBeenCalledWith(DEFAULT_SOCKET_ID);
            expect(mockServer.socketsLeave).toHaveBeenCalledWith(`${SocketRooms.ChatRoom}${DEFAULT_GAME_ID}`);
        });

        it('calls socketsLeave exactly three times — once per game room', () => {
            service.removeSocketFromGameRooms(DEFAULT_SOCKET_ID, DEFAULT_GAME_ID);

            // eslint-disable-next-line @typescript-eslint/no-magic-numbers -- we expect exactly three calls to socketsLeave for the three game rooms
            expect(mockServer.socketsLeave).toHaveBeenCalledTimes(3);
        });

        it('does not emit any socket event when removing rooms', () => {
            service.removeSocketFromGameRooms(DEFAULT_SOCKET_ID, DEFAULT_GAME_ID);

            expect(mockServer.emit).toHaveBeenCalledTimes(0);
        });
    });
});
