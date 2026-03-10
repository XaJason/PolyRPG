/**
 * AI-DECLARATION : Test where 100% made by AI, since it's not evaluated
 * INTEGRATION TEST STRATEGY
 * WebSocket Events Flow - Comprehensive Testing
 *
 * This test suite validates the complete WebSocket event flow:
 * 1. Client connects and emits socket events
 * 2. Gateway receives and processes events
 * 3. Domain events are emitted via EventEmitter2
 * 4. Services handle domain events
 * 5. Responses are broadcast back to clients via WebSocket
 *
 * COVERAGE - Basic Scenarios:
 * - Socket connection and disconnection
 * - Room join operations (GameMap, AvailableGames, GameLobby, GameRoom, ChatRoom)
 * - Avatar selection events (taken/released)
 * - Chat message flow
 * - Single client operations
 *
 * COVERAGE - Advanced Scenarios:
 * - Multiple client broadcasting
 * - Player disconnect flow and cleanup
 * - Error handling in event flow
 * - Socket disconnection and module cleanup
 */

import { DomainEvents } from '@app/enum/domain-events.enum';
import { GeneralGateway } from '@app/gateways/general/general.gateway';
import { ErrorSchema } from '@app/model/schema/error.interface';
import { AvatarSelectionService } from '@app/services/avatar-selection/avatar-selection.service';
import { ChatMessageService } from '@app/services/chat-message/chat-message.service';
import { GameStoreService } from '@app/services/game/game-store.service';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { ErrorType } from '@common/enum/error-type.enum';
import { SocketEvents } from '@common/enum/socket-events.enum';
import {
    AvatarPayload,
    PlayerDisconnectedPayload,
    ReceiveMessagePayload,
    TakenAvatarsPayload,
} from '@common/interface/socket-emit-payloads.interface';
import { ConsoleLogger, INestApplication, Logger } from '@nestjs/common';
import { EventEmitter2, EventEmitterModule } from '@nestjs/event-emitter';
import { Test, TestingModule } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import { Socket as ClientSocket, io } from 'socket.io-client';

describe('WebSocket Events Integration Tests', () => {
    let app: INestApplication;
    let socketEmitService: SocketEmitService;
    let avatarSelectionService: AvatarSelectionService;
    let chatMessageService: ChatMessageService;
    let playerService: PlayerService;
    let gameStoreService: GameStoreService;
    let clientSocket1: ClientSocket;
    let clientSocket2: ClientSocket;
    let clientSocket3: ClientSocket;
    let consoleErrorSpy: jest.SpyInstance;
    let consoleLoggerErrorSpy: jest.SpyInstance;
    let eventEmitter: EventEmitter2;
    let TEST_PORT: number;
    let SOCKET_URL: string;
    const CONNECTION_TIMEOUT = 5000;
    const SHORT_WAIT = 100;
    const MEDIUM_WAIT = 200;
    const LONG_WAIT = 300;
    const EXTRA_LONG_WAIT = 400;
    const CHAT_WAIT = 600; // Extra time for chat message event processing
    const TEST_TIMEOUT = 30000;
    const EXPECTED_CLIENTS = 3;
    const CLEANUP_WAIT = 50;
    interface CloseableServer {
        close?: (callback: (err?: Error) => void) => void;
    }
    const ENABLED_LOG_LEVELS: ('log' | 'error' | 'warn' | 'debug' | 'verbose' | 'fatal')[] = ['log', 'error', 'warn', 'debug', 'verbose', 'fatal'];

    const expectDomainErrorType = (error: unknown, expectedType: ErrorType): void => {
        const domainError = error as ErrorSchema;
        expect(domainError.type).toBe(expectedType);
    };

    // Mock data
    const mockGame = {
        id: randomUUID(),
        name: 'Test Game',
        hostName: 'Host Player',
        players: [
            {
                id: randomUUID(),
                name: 'Player 1',
                avatarIndex: 0,
                isHost: true,
                stats: { health: 100, attack: 10, defense: 5, speed: 3 },
                state: { remainingHealth: 100, remainingMoves: 3, remainingActions: 2, numberOfBattlesWon: 0 },
            },
            {
                id: randomUUID(),
                name: 'Player 2',
                avatarIndex: 1,
                isHost: false,
                stats: { health: 90, attack: 12, defense: 4, speed: 4 },
                state: { remainingHealth: 90, remainingMoves: 4, remainingActions: 2, numberOfBattlesWon: 0 },
            },
        ],
        selectedAvatars: new Set([0, 1]),
        isStarted: false,
        isCompleted: false,
    };

    beforeAll(async () => {
        Logger.overrideLogger(false); // Disable all logging during tests
        consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined);
        consoleLoggerErrorSpy = jest.spyOn(ConsoleLogger.prototype, 'error').mockImplementation(() => undefined);

        const moduleFixture: TestingModule = await Test.createTestingModule({
            imports: [EventEmitterModule.forRoot()],
            providers: [
                GeneralGateway,
                SocketEmitService,
                AvatarSelectionService,
                ChatMessageService,
                PlayerService,
                {
                    provide: GameStoreService,
                    useValue: {
                        getFullGame: jest.fn().mockResolvedValue(mockGame),
                        createGame: jest.fn(),
                        updateGame: jest.fn(),
                        deleteGame: jest.fn(),
                    },
                },
            ],
        }).compile();

        app = moduleFixture.createNestApplication();
        // Use port 0 to let the OS assign an available port
        await app.listen(0);

        // Get the actual assigned port
        const address = app.getHttpServer().address();
        TEST_PORT = typeof address === 'string' ? parseInt(address.split(':').pop() || '3001', 10) : address.port;
        SOCKET_URL = `http://localhost:${TEST_PORT}`;

        socketEmitService = moduleFixture.get<SocketEmitService>(SocketEmitService);
        avatarSelectionService = moduleFixture.get<AvatarSelectionService>(AvatarSelectionService);
        chatMessageService = moduleFixture.get<ChatMessageService>(ChatMessageService);
        playerService = moduleFixture.get<PlayerService>(PlayerService);
        gameStoreService = moduleFixture.get<GameStoreService>(GameStoreService);
        eventEmitter = moduleFixture.get<EventEmitter2>(EventEmitter2);
        eventEmitter.on(DomainEvents.PlayerSocketDisconnected, ({ socketId }: { socketId: string }) => {
            playerService.removePlayerSocket(socketId);
        });
    });

    afterAll(async () => {
        // Disconnect all client sockets before closing the app
        if (clientSocket1?.connected) {
            clientSocket1.disconnect();
            clientSocket1 = null as unknown as ClientSocket;
        }
        if (clientSocket2?.connected) {
            clientSocket2.disconnect();
            clientSocket2 = null as unknown as ClientSocket;
        }
        if (clientSocket3?.connected) {
            clientSocket3.disconnect();
            clientSocket3 = null as unknown as ClientSocket;
        }

        // Wait for cleanup
        await new Promise((resolve) => setTimeout(resolve, SHORT_WAIT));

        // Close the NestJS application
        if (app) {
            const gateway = app.get<GeneralGateway>(GeneralGateway);
            const gatewayServer = gateway.getServer() as unknown as CloseableServer;
            if (gatewayServer && typeof gatewayServer.close !== 'function') {
                gatewayServer.close = (callback: (err?: Error) => void) => callback();
            }
            await app.close();
        }

        consoleErrorSpy.mockRestore();
        consoleLoggerErrorSpy.mockRestore();

        Logger.overrideLogger(ENABLED_LOG_LEVELS);
    });

    beforeEach(() => {
        jest.clearAllMocks();
    });

    afterEach(async () => {
        if (clientSocket1?.connected) {
            clientSocket1.disconnect();
            clientSocket1 = null as unknown as ClientSocket;
        }
        if (clientSocket2?.connected) {
            clientSocket2.disconnect();
            clientSocket2 = null as unknown as ClientSocket;
        }
        if (clientSocket3?.connected) {
            clientSocket3.disconnect();
            clientSocket3 = null as unknown as ClientSocket;
        }
        // Give a small time for cleanup
        await new Promise((resolve) => setTimeout(resolve, CLEANUP_WAIT));
    });

    const connectClient = (): Promise<ClientSocket> => {
        return new Promise((resolve, reject) => {
            const socket = io(SOCKET_URL, {
                transports: ['websocket'],
                forceNew: true,
            });

            const timeout = setTimeout(() => {
                socket.removeAllListeners(SocketEvents.Connect);
                socket.removeAllListeners('connect_error');
                socket.disconnect();
                reject(new Error('Connection timeout'));
            }, CONNECTION_TIMEOUT);

            socket.once(SocketEvents.Connect, () => {
                clearTimeout(timeout);
                socket.removeAllListeners('connect_error');
                resolve(socket);
            });

            socket.once('connect_error', (error) => {
                clearTimeout(timeout);
                socket.removeAllListeners(SocketEvents.Connect);
                socket.disconnect();
                reject(error);
            });
        });
    };

    describe('Socket Connection and Room Management', () => {
        it('should establish socket connection successfully', async () => {
            clientSocket1 = await connectClient();
            expect(clientSocket1.connected).toBe(true);
            expect(clientSocket1.id).toBeDefined();
        });

        it(
            'should join GameMapRoom and receive updates',
            (done) => {
                connectClient().then((socket) => {
                    clientSocket1 = socket;

                    socket.on(SocketEvents.GameMapUpdated, () => {
                        expect(true).toBe(true);
                        done();
                    });

                    socket.emit(SocketEvents.JoinGameMapRoom);

                    // Simulate a map update broadcast
                    setTimeout(() => {
                        socketEmitService.emitGameMapUpdate();
                    }, SHORT_WAIT);
                });
            },
            TEST_TIMEOUT,
        );

        it(
            'should join AvailableGamesRoom and receive updates',
            (done) => {
                connectClient().then((socket) => {
                    clientSocket1 = socket;

                    socket.on(SocketEvents.AvailableGamesUpdated, () => {
                        expect(true).toBe(true);
                        done();
                    });

                    socket.emit(SocketEvents.JoinAvailableGamesRoom);

                    // Simulate available games update
                    setTimeout(() => {
                        socketEmitService.emitAvailableGamesUpdate();
                    }, SHORT_WAIT);
                });
            },
            TEST_TIMEOUT,
        );

        it(
            'should join GameLobbyRoom and receive taken avatars',
            (done) => {
                connectClient().then((socket) => {
                    clientSocket1 = socket;
                    const gameId = mockGame.id;

                    socket.on(SocketEvents.TakenAvatars, (data: TakenAvatarsPayload) => {
                        expect(data.takenAvatars).toBeDefined();
                        expect(Array.isArray(data.takenAvatars)).toBe(true);
                        done();
                    });

                    socket.emit(SocketEvents.JoinGameLobbyRoom, { gameId });
                });
            },
            TEST_TIMEOUT,
        );

        it(
            'should join GameRoom and register player socket',
            (done) => {
                connectClient().then((socket) => {
                    clientSocket1 = socket;
                    const gameId = mockGame.id;
                    const playerId = mockGame.players[0].id;

                    socket.emit(SocketEvents.JoinGameRoom, { gameId, playerId });

                    // Wait for event processing
                    setTimeout(() => {
                        const playerInfo = playerService.getPlayerAndGameFromSocketId(socket.id);
                        expect(playerInfo).toBeDefined();
                        expect(playerInfo?.gameId).toBe(gameId);
                        expect(playerInfo?.playerId).toBe(playerId);
                        done();
                    }, MEDIUM_WAIT);
                });
            },
            TEST_TIMEOUT,
        );

        it(
            'should join ChatRoom successfully and receive broadcasts',
            (done) => {
                const gameId = mockGame.id;
                const playerId = mockGame.players[0].id;

                Promise.all([connectClient(), connectClient()])
                    .then(([socket1, socket2]) => {
                        clientSocket1 = socket1;
                        clientSocket2 = socket2;

                        socket1.emit(SocketEvents.JoinGameRoom, { gameId, playerId });
                        socket1.emit(SocketEvents.JoinGameLobbyRoom, { gameId });
                        socket2.emit(SocketEvents.JoinGameLobbyRoom, { gameId });

                        socket1.emit(SocketEvents.JoinChatRoom, { gameId });
                        socket2.emit(SocketEvents.JoinChatRoom, { gameId });

                        socket2.on(SocketEvents.MessageReceived, (data: ReceiveMessagePayload) => {
                            expect(data.message).toBe('Room join test');
                            done();
                        });

                        setTimeout(() => {
                            socket1.emit(SocketEvents.SendMessage, { gameId, message: 'Room join test' });
                        }, CHAT_WAIT);
                    })
                    .catch((error) => {
                        done(error);
                    });
            },
            TEST_TIMEOUT,
        );
    });

    describe('Avatar Selection Event Flow', () => {
        it(
            'should handle avatar taken event and broadcast to lobby',
            (done) => {
                const gameId = mockGame.id;
                const avatarIndex = 2;

                Promise.all([connectClient(), connectClient()]).then(([socket1, socket2]) => {
                    clientSocket1 = socket1;
                    clientSocket2 = socket2;

                    // Both clients join the lobby
                    socket1.emit(SocketEvents.JoinGameLobbyRoom, { gameId });
                    socket2.emit(SocketEvents.JoinGameLobbyRoom, { gameId });

                    // Client 2 listens for avatar taken broadcast
                    socket2.on(SocketEvents.AvatarTaken, (data: AvatarPayload) => {
                        expect(data.avatarIndex).toBe(avatarIndex);
                        done();
                    });

                    // Wait for rooms to be joined then client 1 takes avatar
                    setTimeout(() => {
                        // Mock that avatar is not yet taken
                        mockGame.selectedAvatars = new Set([0, 1]);
                        socket1.emit(SocketEvents.AvatarTaken, { gameId, avatarIndex });
                    }, MEDIUM_WAIT);
                });
            },
            TEST_TIMEOUT,
        );

        it(
            'should handle avatar released event and broadcast to lobby',
            (done) => {
                const gameId = mockGame.id;
                const avatarIndex = 1;

                Promise.all([connectClient(), connectClient()]).then(([socket1, socket2]) => {
                    clientSocket1 = socket1;
                    clientSocket2 = socket2;

                    socket1.emit(SocketEvents.JoinGameLobbyRoom, { gameId });
                    socket2.emit(SocketEvents.JoinGameLobbyRoom, { gameId });

                    socket2.on(SocketEvents.AvatarReleased, (data: AvatarPayload) => {
                        expect(data.avatarIndex).toBe(avatarIndex);
                        done();
                    });

                    setTimeout(() => {
                        // Set avatar as taken before releasing
                        mockGame.selectedAvatars = new Set([0, 1]);
                        socket1.emit(SocketEvents.AvatarReleased, { gameId, avatarIndex });
                    }, MEDIUM_WAIT);
                });
            },
            TEST_TIMEOUT,
        );

        it(
            'should release selected avatar on disconnect during character selection with temporary player id',
            (done) => {
                const gameId = mockGame.id;
                const avatarIndex = 6;

                Promise.all([connectClient(), connectClient()]).then(([selectorSocket, observerSocket]) => {
                    clientSocket1 = selectorSocket;
                    clientSocket2 = observerSocket;

                    observerSocket.on(SocketEvents.AvatarReleased, (data: AvatarPayload) => {
                        expect(data.avatarIndex).toBe(avatarIndex);
                        done();
                    });

                    selectorSocket.emit(SocketEvents.JoinGameLobbyRoom, { gameId });
                    observerSocket.emit(SocketEvents.JoinGameLobbyRoom, { gameId });

                    setTimeout(() => {
                        mockGame.selectedAvatars = new Set([0, 1]);
                        selectorSocket.emit(SocketEvents.AvatarTaken, { gameId, avatarIndex });

                        setTimeout(() => {
                            selectorSocket.disconnect();
                        }, SHORT_WAIT);
                    }, MEDIUM_WAIT);
                });
            },
            TEST_TIMEOUT,
        );

        it(
            'should prevent duplicate avatar selection',
            (done) => {
                const gameId = mockGame.id;
                const avatarIndex = 0; // Already taken in mock

                connectClient().then((socket) => {
                    clientSocket1 = socket;

                    socket.emit(SocketEvents.JoinGameLobbyRoom, { gameId });

                    setTimeout(async () => {
                        mockGame.selectedAvatars = new Set([0]); // Avatar already taken

                        try {
                            await avatarSelectionService.selectAvatar(gameId, avatarIndex);
                            done(new Error('Should have thrown error for duplicate avatar'));
                        } catch (error) {
                            expect(error).toBeDefined();
                            expectDomainErrorType(error, ErrorType.Conflict);
                            done();
                        }
                    }, MEDIUM_WAIT);
                });
            },
            TEST_TIMEOUT,
        );
    });

    describe('Chat Message Event Flow', () => {
        it(
            'should handle chat message and broadcast to chat room',
            (done) => {
                const gameId = mockGame.id;
                const playerId = mockGame.players[0].id;
                const message = 'Hello, team!';

                Promise.all([connectClient(), connectClient()])
                    .then(([socket1, socket2]) => {
                        clientSocket1 = socket1;
                        clientSocket2 = socket2;

                        // Setup: Join game room and chat room
                        socket1.emit(SocketEvents.JoinGameRoom, { gameId, playerId });
                        socket1.emit(SocketEvents.JoinChatRoom, { gameId });
                        socket2.emit(SocketEvents.JoinChatRoom, { gameId });

                        socket2.on(SocketEvents.MessageReceived, (data: ReceiveMessagePayload) => {
                            expect(data.message).toBe(message);
                            expect(data.senderName).toBeDefined();
                            expect(data.time).toBeDefined();
                            done();
                        });

                        setTimeout(() => {
                            socket1.emit(SocketEvents.SendMessage, { gameId, message });
                        }, EXTRA_LONG_WAIT);
                    })
                    .catch((error) => {
                        done(error);
                    });
            },
            TEST_TIMEOUT,
        );

        it(
            'should include sender name and timestamp in chat message received by other clients',
            (done) => {
                const gameId = mockGame.id;
                const playerId = mockGame.players[0].id;
                const message = 'Test message';

                Promise.all([connectClient(), connectClient()])
                    .then(([socket1, socket2]) => {
                        clientSocket1 = socket1;
                        clientSocket2 = socket2;

                        socket1.emit(SocketEvents.JoinGameRoom, { gameId, playerId });

                        socket1.emit(SocketEvents.JoinChatRoom, { gameId });
                        socket2.emit(SocketEvents.JoinChatRoom, { gameId });

                        socket2.on(SocketEvents.MessageReceived, (data: ReceiveMessagePayload) => {
                            try {
                                expect(data.message).toBe(message);
                                expect(data.senderName).toBe('Player 1');
                                expect(data.time).toMatch(/^\d{4}-\d{2}-\d{2}T/);
                                done();
                            } catch (error) {
                                done(error);
                            }
                        });

                        setTimeout(() => {
                            socket1.emit(SocketEvents.SendMessage, { gameId, message });
                        }, CHAT_WAIT);
                    })
                    .catch((error) => {
                        done(error);
                    });
            },
            TEST_TIMEOUT,
        );

        it('should not send message if player not found', async () => {
            const gameId = mockGame.id;
            const invalidSocketId = 'ojIckSD2jqNzOqIrAGz4';
            const message = 'This should fail';

            try {
                await chatMessageService.handleMessageSent({
                    gameId,
                    message,
                    socketId: invalidSocketId,
                });
                fail('Should have thrown error');
            } catch (error) {
                expect(error).toBeDefined();
                expectDomainErrorType(error, ErrorType.Internal);
            }
        });
    });

    describe('Player Disconnect Flow', () => {
        it(
            'should emit player disconnected event on socket disconnect',
            (done) => {
                const gameId = mockGame.id;
                const playerId = mockGame.players[1].id;

                Promise.all([connectClient(), connectClient()]).then(([socket1, socket2]) => {
                    clientSocket1 = socket1;
                    clientSocket2 = socket2;

                    socket1.emit(SocketEvents.JoinGameRoom, { gameId, playerId: mockGame.players[0].id });
                    socket2.emit(SocketEvents.JoinGameRoom, { gameId, playerId });

                    socket1.on(SocketEvents.PlayerDisconnected, (data: PlayerDisconnectedPayload) => {
                        expect(data.playerId).toBe(playerId);
                        done();
                    });

                    setTimeout(() => {
                        socket2.disconnect();
                    }, LONG_WAIT);
                });
            },
            TEST_TIMEOUT,
        );

        it(
            'should clean up player socket mapping on disconnect',
            (done) => {
                const gameId = mockGame.id;
                const playerId = mockGame.players[0].id;

                connectClient().then((socket) => {
                    clientSocket1 = socket;

                    socket.emit(SocketEvents.JoinGameRoom, { gameId, playerId });

                    setTimeout(() => {
                        const socketId = socket.id;
                        expect(playerService.getPlayerAndGameFromSocketId(socketId)).toBeDefined();

                        // Listen for actual disconnect event
                        socket.on(SocketEvents.Disconnect, () => {
                            setTimeout(() => {
                                expect(playerService.getPlayerAndGameFromSocketId(socketId)).toBeNull();
                                done();
                            }, SHORT_WAIT);
                        });

                        socket.disconnect();
                    }, MEDIUM_WAIT);
                });
            },
            TEST_TIMEOUT,
        );
    });

    describe('Multiple Clients Broadcasting', () => {
        it(
            'should broadcast avatar updates to all clients in lobby',
            (done) => {
                const gameId = mockGame.id;
                const avatarIndex = 3;
                let receivedCount = 0;

                Promise.all([connectClient(), connectClient(), connectClient()]).then(([socket1, socket2, socket3]) => {
                    clientSocket1 = socket1;
                    clientSocket2 = socket2;
                    clientSocket3 = socket3;

                    socket1.emit(SocketEvents.JoinGameLobbyRoom, { gameId });
                    socket2.emit(SocketEvents.JoinGameLobbyRoom, { gameId });
                    socket3.emit(SocketEvents.JoinGameLobbyRoom, { gameId });

                    const checkComplete = () => {
                        receivedCount++;
                        if (receivedCount === EXPECTED_CLIENTS) {
                            done();
                        }
                    };

                    socket1.on(SocketEvents.AvatarTaken, checkComplete);
                    socket2.on(SocketEvents.AvatarTaken, checkComplete);
                    socket3.on(SocketEvents.AvatarTaken, checkComplete);

                    setTimeout(() => {
                        mockGame.selectedAvatars = new Set([0, 1, 2]);
                        socket1.emit(SocketEvents.AvatarTaken, { gameId, avatarIndex });
                    }, LONG_WAIT);
                });
            },
            TEST_TIMEOUT,
        );

        it(
            'should broadcast chat messages to all clients in chat room excluding the sender',
            (done) => {
                const gameId = mockGame.id;
                const playerId = mockGame.players[0].id;
                const playerId2 = mockGame.players[1].id;
                const playerId3 = randomUUID(); // Not in game
                const message = 'Broadcast test';
                let receivedCount = 0;
                const EXPECTED_BROADCAST_RECEIVERS = 2;

                Promise.all([connectClient(), connectClient(), connectClient()])
                    .then(([socket1, socket2, socket3]) => {
                        clientSocket1 = socket1;
                        clientSocket2 = socket2;
                        clientSocket3 = socket3;

                        socket1.emit(SocketEvents.JoinGameRoom, { gameId, playerId });
                        socket2.emit(SocketEvents.JoinGameRoom, { gameId, playerId: playerId2 });
                        socket3.emit(SocketEvents.JoinGameRoom, { gameId, playerId: playerId3 });

                        [socket1, socket2, socket3].forEach((socket) => {
                            socket.emit(SocketEvents.JoinChatRoom, { gameId });
                        });

                        const checkComplete = () => {
                            receivedCount++;
                            if (receivedCount === EXPECTED_BROADCAST_RECEIVERS) {
                                done();
                            }
                        };

                        socket1.on(SocketEvents.MessageReceived, () => {
                            done(new Error('Sender received their own broadcasted message'));
                        });

                        socket2.on(SocketEvents.MessageReceived, checkComplete);
                        socket3.on(SocketEvents.MessageReceived, checkComplete);

                        setTimeout(() => {
                            socket1.emit(SocketEvents.SendMessage, { gameId, message });
                        }, EXTRA_LONG_WAIT);
                    })
                    .catch((error) => {
                        done(error);
                    });
            },
            TEST_TIMEOUT,
        );
    });

    describe('Error Handling', () => {
        it('should handle errors gracefully when game not found', async () => {
            jest.spyOn(gameStoreService, 'getFullGame').mockRejectedValueOnce(new Error('Game not found'));

            try {
                await avatarSelectionService.selectAvatar('non-existent-game', 0);
                fail('Should have thrown error');
            } catch (error) {
                expect(error).toBeDefined();
            }
        });
    });
});
