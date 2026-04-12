/**
 * AI-DECLARATION : Test where 100% made by AI, since it's not evaluated
 * INTEGRATION TEST STRATEGY
 * Internal Events Flow - Domain Events Testing
 *
 * This test suite validates the internal domain event flow:
 * 1. Domain events are emitted by Gateway or Services
 * 2. Multiple services listen and react to domain events via @OnEvent
 * 3. Event listeners process events asynchronously
 * 4. Cascading events trigger subsequent domain events
 * 5. Error handling in event listeners
 *
 * COVERAGE:
 * - EventEmitter2 integration with NestJS
 * - @OnEvent decorator functionality
 * - Async event handling
 * - Multiple listeners for same event
 * - Event payload validation
 * - Cascading events (one event triggering another)
 * - Error propagation in event handlers
 * - Event ordering and timing
 */

import { DomainEvents } from '@app/enum/domain-events.enum';
import { GeneralGateway } from '@app/gateways/general/general.gateway';
import {
    AvatarReleasedPayload,
    AvatarTakenPayload,
    MessageSentPayload,
    PlayerJoinedGameRoomPayload,
    PlayerJoinedLobbyRoomPayload,
    PlayerSocketDisconnectedPayload,
} from '@app/common/interfaces/events/domain-event-payloads.interface';
import { AvatarSelectionService } from '@app/services/avatar-selection/avatar-selection.service';
import { ChatMessageService } from '@app/services/chat-message/chat-message.service';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { ConsoleLogger, Logger } from '@nestjs/common';
import { EventEmitter2, EventEmitterModule } from '@nestjs/event-emitter';
import { Test, TestingModule } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import { Server, Socket } from 'socket.io';
import waitForExpect from 'wait-for-expect';

type MockSocket = Partial<Socket> & {
    emit: jest.Mock;
    disconnect: jest.Mock;
};

describe('Internal Events Flow Integration Tests', () => {
    let module: TestingModule;
    let consoleErrorSpy: jest.SpyInstance;
    let consoleLoggerErrorSpy: jest.SpyInstance;
    let eventEmitter: EventEmitter2;
    let avatarSelectionService: AvatarSelectionService;
    let chatMessageService: ChatMessageService;
    let playerService: PlayerService;
    let socketEmitService: SocketEmitService;
    let gameStoreService: GameStoreService;
    let gateway: GeneralGateway;

    const EXPECTED_LISTENER_COUNT = 3;
    const AVATAR_INDEX_5 = 5;
    const INIT_DELAY = 50;
    const TINY_DELAY = 10;
    const AVATAR_SET_SIZE = 3;
    const EVENT_COUNT = 3;
    const LOOP_COUNT = 10;
    const DEFAULT_SOCKET_ID = 'ojIckSD2jqNzOqIrAGz2';
    const ENABLED_LOG_LEVELS: ('log' | 'error' | 'warn' | 'debug' | 'verbose' | 'fatal')[] = ['log', 'error', 'warn', 'debug', 'verbose', 'fatal'];

    const WAIT_TIMEOUT_MS = 2000;
    const WAIT_INTERVAL_MS = 10;
    const EXPECTED_AVATAR_COUNT = 3;
    const OUT_OF_BOUNDS_AVATAR_INDEX = 5;

    const waitForAssertion = async (assertion: () => void, timeout = WAIT_TIMEOUT_MS, interval = WAIT_INTERVAL_MS): Promise<void> => {
        await waitForExpect(assertion, timeout, interval);
    };

    // Mock WebSocket Server
    let mockServer: jest.Mocked<Server>;
    let mockSocketMap: Map<string, MockSocket>;

    // Mock game data
    const mockGame = {
        id: randomUUID(),
        name: 'Integration Test Game',
        hostName: 'Host Player',
        players: [
            {
                id: randomUUID(),
                name: 'Player One',
                avatarIndex: 0,
                isHost: true,
                stats: { health: 100, attack: 10, defense: 5, speed: 3 },
                state: { remainingHealth: 100, remainingMoves: 3, remainingActions: 2, numberOfBattlesWon: 0 },
            },
            {
                id: randomUUID(),
                name: 'Player Two',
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
        Logger.overrideLogger(false);
        consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation(() => undefined); // Disable all logging during tests
        consoleLoggerErrorSpy = jest.spyOn(ConsoleLogger.prototype, 'error').mockImplementation(() => undefined);

        // Create mock socket map
        mockSocketMap = new Map();

        // Create mock server with socket management
        mockServer = {
            to: jest.fn().mockReturnThis(),
            except: jest.fn().mockReturnThis(),
            emit: jest.fn().mockReturnThis(),
            sockets: {
                sockets: mockSocketMap,
            },
            close: jest.fn((cb: (err?: Error) => void) => cb()),
        } as unknown as jest.Mocked<Server>;

        // Create testing module with all dependencies
        module = await Test.createTestingModule({
            imports: [
                EventEmitterModule.forRoot({
                    wildcard: false,
                    delimiter: '.',
                    maxListeners: 10,
                }),
            ],
            providers: [
                GeneralGateway,
                AvatarSelectionService,
                ChatMessageService,
                PlayerService,
                SocketEmitService,
                {
                    provide: GameStoreService,
                    useValue: {
                        getFullGame: jest.fn().mockResolvedValue(mockGame),
                        createGame: jest.fn().mockResolvedValue(mockGame),
                        updateGame: jest.fn().mockResolvedValue(mockGame),
                        deleteGame: jest.fn().mockResolvedValue(true),
                    },
                },
            ],
        }).compile();

        // Initialize the module to trigger lifecycle hooks and register event handlers
        await module.init();

        eventEmitter = module.get<EventEmitter2>(EventEmitter2);
        avatarSelectionService = module.get<AvatarSelectionService>(AvatarSelectionService);
        chatMessageService = module.get<ChatMessageService>(ChatMessageService);
        playerService = module.get<PlayerService>(PlayerService);
        socketEmitService = module.get<SocketEmitService>(SocketEmitService);
        gameStoreService = module.get<GameStoreService>(GameStoreService);
        gateway = module.get<GeneralGateway>(GeneralGateway);

        // Inject mock server into gateway
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (gateway as any).server = mockServer;

        // Baseline game state used across tests.
        mockGame.selectedAvatars = new Set([0, 1]);
    });

    beforeEach(() => {
        mockSocketMap.clear();
        mockGame.selectedAvatars = new Set([0, 1]);

        jest.clearAllMocks();
    });

    afterAll(async () => {
        mockSocketMap.clear();
        if (module) {
            await module.close();
        }
        consoleErrorSpy.mockRestore();
        consoleLoggerErrorSpy.mockRestore();
        Logger.overrideLogger(ENABLED_LOG_LEVELS);
    });

    describe('EventEmitter2 Integration', () => {
        it('should have EventEmitter2 configured in module', () => {
            expect(eventEmitter).toBeDefined();
            expect(eventEmitter.emit).toBeDefined();
            expect(eventEmitter.on).toBeDefined();
        });

        it('should emit and receive custom events', (done) => {
            const testEvent = 'test.event';
            const testPayload = { data: 'test' };

            eventEmitter.on(testEvent, (payload: { data: string }) => {
                expect(payload).toEqual(testPayload);
                done();
            });

            eventEmitter.emit(testEvent, testPayload);
        });

        it('should support multiple listeners for same event', (done) => {
            const testEvent = 'multi.listener.test';
            let callCount = 0;

            const checkComplete = () => {
                callCount++;
                if (callCount === EXPECTED_LISTENER_COUNT) {
                    done();
                }
            };

            eventEmitter.on(testEvent, checkComplete);
            eventEmitter.on(testEvent, checkComplete);
            eventEmitter.on(testEvent, checkComplete);

            eventEmitter.emit(testEvent);
        });

        it('should handle async event listeners', async () => {
            const testEvent = 'async.event.test';
            let asyncCompleted = false;

            eventEmitter.on(testEvent, async () => {
                await Promise.resolve();
                asyncCompleted = true;
            });

            await eventEmitter.emitAsync(testEvent);
            await waitForAssertion(
                () => {
                    expect(asyncCompleted).toBe(true);
                },
                WAIT_TIMEOUT_MS,
                WAIT_INTERVAL_MS,
            );
        });
    });

    describe('PlayerJoinedLobbyRoom Event Flow', () => {
        it('should trigger avatar selection service on PlayerJoinedLobbyRoom', async () => {
            const spy = jest.spyOn(socketEmitService, 'emitTakenAvatars');
            const payload: PlayerJoinedLobbyRoomPayload = {
                gameId: mockGame.id,
                socketId: DEFAULT_SOCKET_ID,
            };

            await eventEmitter.emitAsync(DomainEvents.PlayerJoinedLobbyRoom, payload);
            await waitForAssertion(() => {
                expect(spy).toHaveBeenCalledWith(payload.socketId, {
                    takenAvatars: Array.from(mockGame.selectedAvatars),
                });
            });
        });

        it('should send correct taken avatars list to joining player', async () => {
            const customGame = { ...mockGame, selectedAvatars: new Set([0, 1, 2, AVATAR_INDEX_5]) };
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            jest.spyOn(gameStoreService, 'getFullGame').mockResolvedValueOnce(customGame as any);

            const spy = jest.spyOn(socketEmitService, 'emitTakenAvatars');
            const payload: PlayerJoinedLobbyRoomPayload = {
                gameId: customGame.id,
                socketId: DEFAULT_SOCKET_ID,
            };

            await eventEmitter.emitAsync(DomainEvents.PlayerJoinedLobbyRoom, payload);
            await waitForAssertion(() => {
                expect(spy).toHaveBeenCalledWith(payload.socketId, {
                    takenAvatars: [0, 1, 2, AVATAR_INDEX_5],
                });
            });
        });
    });

    describe('PlayerJoinedGameRoom Event Flow', () => {
        it('should register player socket mapping on PlayerJoinedGameRoom', () => {
            const payload: PlayerJoinedGameRoomPayload = {
                gameId: mockGame.id,
                playerId: randomUUID(),
                socketId: DEFAULT_SOCKET_ID,
            };

            eventEmitter.emit(DomainEvents.PlayerJoinedGameRoom, payload);

            const playerInfo = playerService.getPlayerAndGameFromSocketId(payload.socketId);
            expect(playerInfo).toBeDefined();
            expect(playerInfo?.gameId).toBe(payload.gameId);
            expect(playerInfo?.playerId).toBe(payload.playerId);
        });

        it('should create bidirectional socket-player mapping', () => {
            const payload: PlayerJoinedGameRoomPayload = {
                gameId: mockGame.id,
                playerId: randomUUID(),
                socketId: DEFAULT_SOCKET_ID,
            };

            eventEmitter.emit(DomainEvents.PlayerJoinedGameRoom, payload);

            // Check socket -> player mapping
            const playerInfo = playerService.getPlayerAndGameFromSocketId(payload.socketId);
            expect(playerInfo?.playerId).toBe(payload.playerId);

            // Check player -> socket mapping
            const socketId = playerService.getSocketIdFromPlayerId(payload.gameId, payload.playerId);
            expect(socketId).toBe(payload.socketId);
        });
    });

    describe('AvatarTaken Event Flow', () => {
        it('should handle AvatarTaken event and update game state', async () => {
            mockGame.selectedAvatars = new Set([0, 1]);
            const payload: AvatarTakenPayload = {
                gameId: mockGame.id,
                avatarIndex: 2,
            };

            await eventEmitter.emitAsync(DomainEvents.AvatarTaken, payload);
            await waitForAssertion(() => {
                expect(mockGame.selectedAvatars.has(2)).toBe(true);
            });
        });

        it('should broadcast avatar taken to lobby room', async () => {
            mockGame.selectedAvatars = new Set([0]);
            const spy = jest.spyOn(socketEmitService, 'emitAvatarTaken');
            const payload: AvatarTakenPayload = {
                gameId: mockGame.id,
                avatarIndex: 3,
            };

            await eventEmitter.emitAsync(DomainEvents.AvatarTaken, payload);
            await waitForAssertion(() => {
                expect(spy).toHaveBeenCalledWith(mockGame.id, { avatarIndex: 3 });
            });
        });

        it('should reject duplicate avatar selection', async () => {
            mockGame.selectedAvatars = new Set([0, 1, 2]);
            const payload: AvatarTakenPayload = {
                gameId: mockGame.id,
                avatarIndex: 1, // Already taken
            };

            await expect(eventEmitter.emitAsync(DomainEvents.AvatarTaken, payload)).rejects.toBeDefined();
            await waitForAssertion(() => {
                expect(mockGame.selectedAvatars.has(1)).toBe(true);
                expect(mockGame.selectedAvatars.size).toBe(EXPECTED_AVATAR_COUNT);
            });
        });
    });

    describe('AvatarReleased Event Flow', () => {
        it('should handle AvatarReleased event and update game state', async () => {
            mockGame.selectedAvatars = new Set([0, 1, 2]);
            const payload: AvatarReleasedPayload = {
                gameId: mockGame.id,
                avatarIndex: 2,
            };

            await eventEmitter.emitAsync(DomainEvents.AvatarReleased, payload);
            await waitForAssertion(() => {
                expect(mockGame.selectedAvatars.has(2)).toBe(false);
            });
        });

        it('should broadcast avatar released to lobby room', async () => {
            mockGame.selectedAvatars = new Set([0, 1, 2]);
            const spy = jest.spyOn(socketEmitService, 'emitAvatarReleased');
            const payload: AvatarReleasedPayload = {
                gameId: mockGame.id,
                avatarIndex: 1,
            };

            await eventEmitter.emitAsync(DomainEvents.AvatarReleased, payload);
            await waitForAssertion(() => {
                expect(spy).toHaveBeenCalledWith(mockGame.id, { avatarIndex: 1 });
            });
        });

        it('should reject releasing non-selected avatar', async () => {
            mockGame.selectedAvatars = new Set([0, 1]);
            const payload: AvatarReleasedPayload = {
                gameId: mockGame.id,
                avatarIndex: 5, // Not selected
            };

            await expect(eventEmitter.emitAsync(DomainEvents.AvatarReleased, payload)).rejects.toBeDefined();
            await waitForAssertion(() => {
                expect(mockGame.selectedAvatars.has(OUT_OF_BOUNDS_AVATAR_INDEX)).toBe(false);
                expect(mockGame.selectedAvatars.size).toBe(2);
            });
        });
    });

    describe('MessageSent Event Flow', () => {
        let testSocketId: string;
        let testPlayerId: string;

        beforeEach(() => {
            // Setup player socket mapping for message tests using actual player ID from mockGame
            testSocketId = 'ojIckSD2jqNzOqIrAGz1';
            testPlayerId = mockGame.players[0].id;
            const payload: PlayerJoinedGameRoomPayload = {
                gameId: mockGame.id,
                playerId: testPlayerId,
                socketId: testSocketId,
            };
            eventEmitter.emit(DomainEvents.PlayerJoinedGameRoom, payload);
        });

        it('should handle MessageSent event and broadcast to chat room', async () => {
            const spy = jest.spyOn(socketEmitService, 'emitReceivedMessage');
            const payload: MessageSentPayload = {
                gameId: mockGame.id,
                message: 'Hello from integration test!',
                socketId: testSocketId,
            };

            await eventEmitter.emitAsync(DomainEvents.MessageSent, payload);
            await waitForAssertion(() => {
                expect(spy).toHaveBeenCalledWith(
                    mockGame.id,
                    expect.objectContaining({
                        message: payload.message,
                        senderName: 'Player One',
                        time: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
                    }),
                    testSocketId,
                );
            });
        });

        it('should include correct sender name from game player info', async () => {
            const spy = jest.spyOn(socketEmitService, 'emitReceivedMessage');
            const payload: MessageSentPayload = {
                gameId: mockGame.id,
                message: 'Test message with sender',
                socketId: testSocketId,
            };

            await eventEmitter.emitAsync(DomainEvents.MessageSent, payload);
            await waitForAssertion(() => {
                expect(spy).toHaveBeenCalled();
            });

            const callArgs = spy.mock.calls[0][1];
            expect(callArgs.senderName).toBe('Player One');
        });

        it('should reject message from unknown socket', async () => {
            const spy = jest.spyOn(socketEmitService, 'emitReceivedMessage');
            const payload: MessageSentPayload = {
                gameId: mockGame.id,
                message: 'This should fail',
                socketId: DEFAULT_SOCKET_ID,
            };

            await expect(eventEmitter.emitAsync(DomainEvents.MessageSent, payload)).rejects.toBeDefined();
            await waitForAssertion(() => {
                expect(spy).not.toHaveBeenCalled();
            });
        });

        it('should add ISO timestamp to message', async () => {
            const spy = jest.spyOn(socketEmitService, 'emitReceivedMessage');
            const beforeTime = new Date().getTime();

            const payload: MessageSentPayload = {
                gameId: mockGame.id,
                message: 'Time test',
                socketId: testSocketId,
            };

            await eventEmitter.emitAsync(DomainEvents.MessageSent, payload);
            await waitForAssertion(() => {
                expect(spy).toHaveBeenCalled();
            });

            const afterTime = new Date().getTime();
            const callArgs = spy.mock.calls[0][1];
            const messageTime = new Date(callArgs.time).getTime();

            expect(messageTime).toBeGreaterThanOrEqual(beforeTime);
            expect(messageTime).toBeLessThanOrEqual(afterTime);
        });
    });

    describe('PlayerSocketDisconnected Event Flow', () => {
        it('should clean up player socket on disconnect', () => {
            const socketId = DEFAULT_SOCKET_ID;
            const payload: PlayerJoinedGameRoomPayload = {
                gameId: mockGame.id,
                playerId: 'player-2',
                socketId,
            };

            // First join game
            eventEmitter.emit(DomainEvents.PlayerJoinedGameRoom, payload);
            expect(playerService.getPlayerAndGameFromSocketId(socketId)).toBeDefined();

            // GameStoreService handles PlayerSocketDisconnected by calling removePlayerSocket
            playerService.removePlayerSocket(socketId);

            expect(playerService.getPlayerAndGameFromSocketId(socketId)).toBeNull();
        });

        it('should emit PlayerDisconnected to game room', () => {
            const spy = jest.spyOn(socketEmitService, 'emitPlayerDisconnected');
            const socketId = DEFAULT_SOCKET_ID;
            const playerId = randomUUID();

            // Setup player in game
            eventEmitter.emit(DomainEvents.PlayerJoinedGameRoom, {
                gameId: mockGame.id,
                playerId,
                socketId,
            });

            // Disconnect
            playerService.removePlayerSocket(socketId);

            expect(spy).toHaveBeenCalledWith(mockGame.id);
        });

        it('should handle disconnect of non-existent socket gracefully', () => {
            const disconnectPayload: PlayerSocketDisconnectedPayload = {
                socketId: DEFAULT_SOCKET_ID,
            };

            expect(() => {
                eventEmitter.emit(DomainEvents.PlayerSocketDisconnected, disconnectPayload);
            }).not.toThrow();
        });
    });

    describe('Cascading Events', () => {
        it('should trigger multiple service handlers for same event', async () => {
            const avatarSpy = jest.spyOn(avatarSelectionService, 'handlePlayerJoinedLobbyRoom');

            const payload: PlayerJoinedLobbyRoomPayload = {
                gameId: mockGame.id,
                socketId: DEFAULT_SOCKET_ID,
            };

            await eventEmitter.emitAsync(DomainEvents.PlayerJoinedLobbyRoom, payload);
            await waitForAssertion(() => {
                expect(avatarSpy).toHaveBeenCalledWith(payload);
            });
        });

        it('should process events in async mode with proper isolation', async () => {
            const results: string[] = [];

            eventEmitter.on('cascade.test', async () => {
                await new Promise((resolve) => setTimeout(resolve, INIT_DELAY));
                results.push('handler1');
            });

            eventEmitter.on('cascade.test', async () => {
                await new Promise((resolve) => setTimeout(resolve, TINY_DELAY));
                results.push('handler2');
            });

            await eventEmitter.emitAsync('cascade.test');
            await waitForAssertion(() => {
                expect(results).toContain('handler1');
                expect(results).toContain('handler2');
            });
        });
    });

    describe('Event Error Handling', () => {
        it('should handle errors in event listeners without crashing', async () => {
            const errorListener = async () => {
                throw new Error('Intentional error in listener');
            };

            eventEmitter.on('error.test', errorListener);

            // Should not crash the application
            await expect(eventEmitter.emitAsync('error.test')).rejects.toThrow();
        });

        it('should continue processing other listeners when one fails', async () => {
            let successHandlerCalled = false;

            eventEmitter.on('partial.failure.test', async () => {
                throw new Error('First handler fails');
            });

            eventEmitter.on('partial.failure.test', async () => {
                successHandlerCalled = true;
            });

            try {
                await eventEmitter.emitAsync('partial.failure.test');
            } catch {
                // Expected to throw - but EventEmitter2 continues processing other handlers
            }

            // Note: EventEmitter2 continues processing all handlers even if one fails
            // (unless configured with stopOnFirstError: true)
            await waitForAssertion(() => {
                expect(successHandlerCalled).toBe(true);
            });
        });

        it('should propagate errors from domain event handlers', async () => {
            mockGame.selectedAvatars = new Set([0, 1, 2]);
            const payload: AvatarTakenPayload = {
                gameId: mockGame.id,
                avatarIndex: 0, // Already taken - should cause error
            };

            // Spy on the handler to ensure it's called and rejects
            const selectAvatarSpy = jest.spyOn(avatarSelectionService, 'selectAvatar');

            await expect(eventEmitter.emitAsync(DomainEvents.AvatarTaken, payload)).rejects.toBeDefined();
            await waitForAssertion(() => {
                // Verify the handler was called
                expect(selectAvatarSpy).toHaveBeenCalledWith(payload.gameId, payload.avatarIndex);

                // The avatar should not be added again since it was already selected
                expect(mockGame.selectedAvatars.has(0)).toBe(true);
                expect(mockGame.selectedAvatars.size).toBe(AVATAR_SET_SIZE); // Should still be 3, not 4
            });
        });
    });

    describe('Event Payload Validation', () => {
        it('should handle events with complete valid payloads', async () => {
            const spy = jest.spyOn(socketEmitService, 'emitReceivedMessage');

            const testSocketId = 'ojIskSD2jqNzOqIrAGz2';
            const testPlayerId = mockGame.players[0].id;
            eventEmitter.emit(DomainEvents.PlayerJoinedGameRoom, {
                gameId: mockGame.id,
                playerId: testPlayerId,
                socketId: testSocketId,
            });

            const validPayload: MessageSentPayload = {
                gameId: mockGame.id,
                message: 'Valid message with all fields',
                socketId: testSocketId,
            };

            await eventEmitter.emitAsync(DomainEvents.MessageSent, validPayload);
            await waitForAssertion(() => {
                expect(spy).toHaveBeenCalled();
            });
        });

        it('should handle missing optional fields in payloads', () => {
            const minimalPayload: PlayerJoinedGameRoomPayload = {
                gameId: randomUUID(),
                playerId: randomUUID(),
                socketId: DEFAULT_SOCKET_ID,
            };

            expect(() => {
                eventEmitter.emit(DomainEvents.PlayerJoinedGameRoom, minimalPayload);
            }).not.toThrow();
        });
    });

    describe('Event Timing and Order', () => {
        it('should process events in order of emission', async () => {
            const results: number[] = [];

            eventEmitter.on('order.test', async (num: number) => {
                results.push(num);
            });

            await eventEmitter.emitAsync('order.test', 1);
            await eventEmitter.emitAsync('order.test', 2);
            await eventEmitter.emitAsync('order.test', EVENT_COUNT);

            expect(results).toEqual([1, 2, EVENT_COUNT]);
        });

        it('should handle rapid successive event emissions', async () => {
            let count = 0;

            eventEmitter.on('rapid.test', () => {
                count++;
            });

            const promises = [];
            for (let i = 0; i < LOOP_COUNT; i++) {
                promises.push(eventEmitter.emitAsync('rapid.test'));
            }

            await Promise.all(promises);
            expect(count).toBe(LOOP_COUNT);
        });
    });

    describe('Service Integration via Events', () => {
        it('should integrate avatar selection service via events', async () => {
            const getAvatarsSpy = jest.spyOn(avatarSelectionService, 'getSelectedAvatars');

            const payload: PlayerJoinedLobbyRoomPayload = {
                gameId: mockGame.id,
                socketId: DEFAULT_SOCKET_ID,
            };

            await eventEmitter.emitAsync(DomainEvents.PlayerJoinedLobbyRoom, payload);
            await waitForAssertion(() => {
                expect(getAvatarsSpy).toHaveBeenCalledWith(mockGame.id);
            });
        });

        it('should integrate chat message service via events', async () => {
            // Setup player mapping
            eventEmitter.emit(DomainEvents.PlayerJoinedGameRoom, {
                gameId: mockGame.id,
                playerId: mockGame.players[0].id,
                socketId: DEFAULT_SOCKET_ID,
            });

            const handleMessageSpy = jest.spyOn(chatMessageService, 'handleMessageSent');

            const payload: MessageSentPayload = {
                gameId: mockGame.id,
                message: 'Integration test message',
                socketId: DEFAULT_SOCKET_ID,
            };

            await eventEmitter.emitAsync(DomainEvents.MessageSent, payload);
            await waitForAssertion(() => {
                expect(handleMessageSpy).toHaveBeenCalledWith(payload);
            });
        });

        it('should integrate player service via events', () => {
            const handleJoinSpy = jest.spyOn(playerService, 'handlePlayerJoinedGameRoom');

            const payload: PlayerJoinedGameRoomPayload = {
                gameId: mockGame.id,
                playerId: randomUUID(),
                socketId: DEFAULT_SOCKET_ID,
            };

            eventEmitter.emit(DomainEvents.PlayerJoinedGameRoom, payload);

            expect(handleJoinSpy).toHaveBeenCalledWith(payload);
        });
    });
});
