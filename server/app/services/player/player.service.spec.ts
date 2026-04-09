/* eslint-disable max-lines -- Exhaustive testing suite.*/
/**
 * TESTING STRATEGY (SPRINT 2)
 * Verifies PlayerService logic in isolation: player creation and DTO validation,
 * unique-name suffix generation, avatar-conflict detection when inserting a joining
 * player, silent socket deregistration when a player leaves voluntarily, and
 * disconnect-emitting socket removal for abrupt departures.
 * SocketEmitService is mocked to suppress real WebSocket broadcasts and assert
 * emission call signatures without a live server.
 *
 * CORE SCENARIOS:
 * - Name conflict resolution with taken suffixes: resolveUniqueName must pick
 *   the lowest available suffix.
 *
 * EDGE CASES:
 * - unregisterPlayerSocket on unknown player: must be a silent no-op with no emission
 *   because the caller is already responsible for any notifications.
 * - removePlayerSocket on unregistered socket: must return immediately without
 *   emitting to prevent spurious disconnect events for stale socket IDs.
 *
 * AI USAGE DECLARATION:
 * - Header comments
 * - Tests
 */

import { UNAUTHORIZED_REQUEST_MESSAGE } from '@app/constants/error.constants';
import { PLAYER_ACTIONS_PER_TURN } from '@app/constants/game-logic.constants';
import {
    HOST_CANNOT_KICK_SELF_MESSAGE,
    KICKED_PLAYER_NOT_FOUND_MESSAGE,
    ONLY_HOST_CAN_KICK_MESSAGE,
    PLAYER_AVATAR_TAKEN_MESSAGE,
    PLAYER_ID_DUPLICATE_MESSAGE,
    PLAYER_KICKED_MESSAGE,
} from '@app/constants/player-errors.constants';
import { GameTestHelper } from '@app/game.test-helper';
import { NewPlayerInfoDto } from '@app/model/dto/player/new-player-info.dto';
import { PlayerInfoDto } from '@app/model/dto/player/player-info.dto';
import { PlayerDto } from '@app/model/dto/player/player.dto';
import { PlayerJoinedGameRoomPayload } from '@app/model/schema/events/domain-event-payloads.interface';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { ErrorType } from '@common/enum/error-type.enum';
import { Test, TestingModule } from '@nestjs/testing';
import * as classTransformer from 'class-transformer';
import * as classValidator from 'class-validator';
import { isUUID } from 'class-validator';

// ── Spec-only constants ──────────────────────────────────────────────────────
const MOCK_SOCKET_ID = 'socket-123';
const MOCK_GAME_ID = 'game-456';
const MOCK_PLAYER_ID = 'player-789';
const MOCK_SOCKET_ID_2 = 'socket-2';
const MOCK_GAME_ID_2 = 'game-2';
const MOCK_PLAYER_ID_2 = 'player-2';
const MOCK_GAME_ID_ALT = 'game-789';
const MOCK_NEW_PLAYER_ID = 'player-new';
const MOCK_DIFFERENT_GAME_ID = 'different-game';
const MOCK_UNKNOWN_SOCKET_ID = 'non-existent-socket';
const MOCK_UNKNOWN_PLAYER_ID = 'non-existent-player';
const MOCK_KICK_GAME_ID = 'game-123';
const MOCK_HOST_SOCKET_ID = 'host-socket';
const MOCK_PLAYER_SOCKET_ID = 'player-socket';
const MOCK_HOST_NAME = 'HostPlayer';
const MOCK_PLAYER_NAME = 'NormalPlayer';
const MOCK_ALT_AVATAR_INDEX = 1;
const INVALID_AVATAR_INDEX = -1;
const MOCK_NAME_OTHER = 'John Pork';
const MOCK_NAME_UNIQUE = 'Islam Makachev';
const MOCK_NAME_TAKEN = 'Diddy';
const MOCK_NAME_MULTI = 'LeBron James';

describe('PlayerService', () => {
    let service: PlayerService;
    let plainToInstance: jest.SpyInstance;
    let validate: jest.SpyInstance;
    let socketEmitService: jest.Mocked<SocketEmitService>;

    const createJoinedPayload = (overrides: Partial<PlayerJoinedGameRoomPayload> = {}): PlayerJoinedGameRoomPayload => ({
        socketId: MOCK_SOCKET_ID,
        gameId: MOCK_GAME_ID,
        playerId: MOCK_PLAYER_ID,
        ...overrides,
    });

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [
                PlayerService,
                {
                    provide: SocketEmitService,
                    useValue: {
                        emitClosedGameRoom: jest.fn().mockReturnValue(true),
                        emitPlayerDisconnected: jest.fn(),
                    },
                },
            ],
        }).compile();

        service = module.get<PlayerService>(PlayerService);
        socketEmitService = module.get(SocketEmitService) as jest.Mocked<SocketEmitService>;
        plainToInstance = jest.spyOn(classTransformer, 'plainToInstance') as unknown as jest.SpyInstance;
        validate = jest.spyOn(classValidator, 'validate') as unknown as jest.SpyInstance;
    });

    afterEach(() => {
        service['playerSocketIds'].clear();
        service['playerIdToSocketId'].clear();
        jest.restoreAllMocks();
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('ID generation (generatePlayerId)', () => {
        it('should generate a valid UUID', () => {
            const playerId = service['generatePlayerId']();
            expect(isUUID(playerId)).toBe(true);
        });
    });

    describe('Player creation (createPlayer)', () => {
        it.each([true, false])('should create a player with isHost=%s', async (isHost) => {
            const playerInfo = GameTestHelper.mockPlayerInfo as PlayerInfoDto;
            await expect(service.createPlayer(playerInfo, isHost)).resolves.toMatchObject({
                ...playerInfo,
                id: expect.any(String),
                isHost,
            });
        });

        it('should reject with validation error if player info is invalid', async () => {
            const playerInfo = { ...GameTestHelper.mockPlayerInfo, avatarIndex: INVALID_AVATAR_INDEX } as PlayerInfoDto;
            await expect(service.createPlayer(playerInfo)).rejects.toMatchObject({
                type: ErrorType.Validation,
            });
            expect(plainToInstance).toHaveBeenCalledWith(NewPlayerInfoDto, playerInfo, { excludeExtraneousValues: true });
            expect(validate).toHaveBeenCalledTimes(1);
        });

        it('should not have duplicate player IDs', async () => {
            const id1 = await service.createPlayer(GameTestHelper.mockPlayerInfo);
            const id2 = await service.createPlayer(GameTestHelper.mockPlayerInfo);
            expect(id1.id).not.toBe(id2.id);
        });
    });

    describe('Default state builder (getBlankPlayerState)', () => {
        it('should return a blank player state based on player stats', () => {
            const playerSpecs = GameTestHelper.mockPlayerSpecs;
            const playerState = service.getBlankPlayerState(playerSpecs);
            expect(playerState).toEqual({
                remainingHealth: playerSpecs.health,
                remainingMoves: playerSpecs.speed,
                remainingActions: PLAYER_ACTIONS_PER_TURN,
                numberOfBattlesWon: 0,
                hasFlag: false,
            });
        });
    });

    describe('Insertion validation (canInsertPlayer)', () => {
        let player1: PlayerDto;
        let player2: PlayerDto;

        beforeEach(async () => {
            player1 = await service.createPlayer(GameTestHelper.mockPlayerInfo);
            player2 = { ...player1, id: service['generatePlayerId'](), name: player1.name + '2', avatarIndex: player1.avatarIndex + 1 };
        });

        it('should return null if the player can be inserted', async () => {
            const result = await service.canInsertPlayer(player1, []);
            expect(result).toBeNull();
        });

        it('should return null if the player name is the same', async () => {
            player2.name = player1.name;
            const result = await service.canInsertPlayer(player2, [player1]);
            expect(result).toBeNull();
        });

        it('should return validation error if avatar index is taken', async () => {
            player2.avatarIndex = player1.avatarIndex;
            const result = await service.canInsertPlayer(player2, [player1]);
            expect(result).toMatchObject({
                type: ErrorType.Validation,
                messages: expect.arrayContaining([expect.stringContaining(PLAYER_AVATAR_TAKEN_MESSAGE)]),
            });
        });

        it('should return internal error if player ID is duplicate', async () => {
            const result = await service.canInsertPlayer(player1, [player1]);
            expect(result).toMatchObject({
                type: ErrorType.Internal,
                message: expect.stringContaining(PLAYER_ID_DUPLICATE_MESSAGE),
            });
        });
    });

    describe('Name conflict resolution (resolveUniqueName)', () => {
        it('should return the desired name if no conflict exists', () => {
            const players = [{ ...GameTestHelper.mockPlayer, name: MOCK_NAME_OTHER }] as PlayerDto[];
            expect(service.resolveUniqueName(MOCK_NAME_UNIQUE, players)).toBe(MOCK_NAME_UNIQUE);
        });

        it('should append -2 when the desired name is already taken', () => {
            const players = [{ ...GameTestHelper.mockPlayer, name: MOCK_NAME_TAKEN }] as PlayerDto[];
            expect(service.resolveUniqueName(MOCK_NAME_TAKEN, players)).toBe(`${MOCK_NAME_TAKEN}-2`);
        });

        it('should increment suffix when lower suffixes are taken', () => {
            const players = [
                { ...GameTestHelper.mockPlayer, name: MOCK_NAME_MULTI, id: 'p1' },
                { ...GameTestHelper.mockPlayer, name: `${MOCK_NAME_MULTI}-2`, id: 'p2' },
                { ...GameTestHelper.mockPlayer, name: `${MOCK_NAME_MULTI}-3`, id: 'p3' },
            ] as PlayerDto[];
            expect(service.resolveUniqueName(MOCK_NAME_MULTI, players)).toBe(`${MOCK_NAME_MULTI}-4`);
        });

        it('should append the lowest available suffix when there are non-sequential suffixes taken', () => {
            const players = [
                { ...GameTestHelper.mockPlayer, name: MOCK_NAME_MULTI, id: 'p1' },
                { ...GameTestHelper.mockPlayer, name: `${MOCK_NAME_MULTI}-3`, id: 'p3' },
            ] as PlayerDto[];
            expect(service.resolveUniqueName(MOCK_NAME_MULTI, players)).toBe(`${MOCK_NAME_MULTI}-2`);
        });
    });

    describe('Socket registration on join (handlePlayerJoinedGameRoom)', () => {
        it('should store player socket information when joining game room', () => {
            const payload = createJoinedPayload();

            service.handlePlayerJoinedGameRoom(payload);

            expect(service['playerSocketIds'].get(payload.socketId)).toEqual({ gameId: payload.gameId, playerId: payload.playerId });
            expect(service['playerIdToSocketId'].get(payload.playerId)).toBe(payload.socketId);
        });
    });

    describe('Socket removal with disconnect emit (removePlayerSocket)', () => {
        const payload = createJoinedPayload();
        beforeEach(() => {
            service.handlePlayerJoinedGameRoom(payload);
        });

        it('should remove player socket and emit signal', () => {
            service.removePlayerSocket(payload.socketId);

            expect(socketEmitService.emitPlayerDisconnected).toHaveBeenCalledWith(payload.gameId);
            expect(service['playerSocketIds'].has(payload.socketId)).toBe(false);
            expect(service['playerIdToSocketId'].has(payload.playerId)).toBe(false);
        });

        it('should not emit signal if socket not found', () => {
            service.removePlayerSocket(MOCK_UNKNOWN_SOCKET_ID);

            expect(socketEmitService.emitPlayerDisconnected).not.toHaveBeenCalled();
        });

        it('should allow re-adding socket after removal', () => {
            service.removePlayerSocket(payload.socketId);

            const newPayload = createJoinedPayload({ gameId: MOCK_GAME_ID_ALT, playerId: MOCK_NEW_PLAYER_ID });
            service.handlePlayerJoinedGameRoom(newPayload);

            expect(service.getPlayerAndGameFromSocketId(newPayload.socketId)).toEqual({
                gameId: newPayload.gameId,
                playerId: newPayload.playerId,
            });
        });

        it('should call emit exactly once when removing socket with valid mapping', () => {
            service.removePlayerSocket(payload.socketId);

            expect(socketEmitService.emitPlayerDisconnected).toHaveBeenCalledTimes(1);
        });
    });

    describe('Silent socket unregister (unregisterPlayerSocket)', () => {
        const payload = createJoinedPayload();
        beforeEach(() => {
            service.handlePlayerJoinedGameRoom(payload);
        });

        it('removes the socket-to-player entry from playerSocketIds without emitting', () => {
            service.unregisterPlayerSocket(payload.gameId, payload.playerId);

            expect(service['playerSocketIds'].has(payload.socketId)).toBe(false);
            expect(socketEmitService.emitPlayerDisconnected).not.toHaveBeenCalled();
        });

        it('removes the player-to-socket entry from playerIdToSocketId', () => {
            service.unregisterPlayerSocket(payload.gameId, payload.playerId);

            expect(service['playerIdToSocketId'].has(payload.playerId)).toBe(false);
        });

        it('makes getSocketIdFromPlayerId return null after deregistration', () => {
            service.unregisterPlayerSocket(payload.gameId, payload.playerId);

            expect(service.getSocketIdFromPlayerId(payload.gameId, payload.playerId)).toBeNull();
        });

        it('is a silent no-op when the player has no registered socket', () => {
            service.unregisterPlayerSocket(payload.gameId, MOCK_UNKNOWN_PLAYER_ID);

            expect(socketEmitService.emitPlayerDisconnected).not.toHaveBeenCalled();
            expect(service['playerSocketIds'].has(payload.socketId)).toBe(true);
        });
    });

    describe('Lookup by socket ID (getPlayerAndGameFromSocketId)', () => {
        const payload = createJoinedPayload();

        beforeEach(() => {
            service.handlePlayerJoinedGameRoom(payload);
        });

        it('should return player info for existing socket', () => {
            const result = service.getPlayerAndGameFromSocketId(payload.socketId);

            expect(result).toEqual({ gameId: payload.gameId, playerId: payload.playerId });
        });

        it('should return null for non-existent socket', () => {
            const result = service.getPlayerAndGameFromSocketId(MOCK_UNKNOWN_SOCKET_ID);

            expect(result).toBeNull();
        });

        it('should return different players for different sockets', () => {
            const payload2 = createJoinedPayload({ socketId: MOCK_SOCKET_ID_2, gameId: MOCK_GAME_ID_2, playerId: MOCK_PLAYER_ID_2 });

            service.handlePlayerJoinedGameRoom(payload2);

            expect(service.getPlayerAndGameFromSocketId(payload.socketId)).toEqual({
                gameId: payload.gameId,
                playerId: payload.playerId,
            });
            expect(service.getPlayerAndGameFromSocketId(payload2.socketId)).toEqual({
                gameId: payload2.gameId,
                playerId: payload2.playerId,
            });
        });
    });

    describe('Lookup socket by player ID (getSocketIdFromPlayerId)', () => {
        const payload = createJoinedPayload();

        beforeEach(() => {
            service.handlePlayerJoinedGameRoom(payload);
        });

        it('should return socket ID for player in correct game', () => {
            const result = service.getSocketIdFromPlayerId(payload.gameId, payload.playerId);

            expect(result).toBe(payload.socketId);
        });

        it('should return null for non-existent player', () => {
            const result = service.getSocketIdFromPlayerId(MOCK_GAME_ID, MOCK_UNKNOWN_PLAYER_ID);

            expect(result).toBeNull();
        });

        it('should return null if player is in different game', () => {
            const result = service.getSocketIdFromPlayerId(MOCK_DIFFERENT_GAME_ID, payload.playerId);

            expect(result).toBeNull();
        });

        it('should return correct socket for multiple players in same game', () => {
            const payload2 = createJoinedPayload({ socketId: MOCK_SOCKET_ID_2, playerId: MOCK_PLAYER_ID_2 });

            service.handlePlayerJoinedGameRoom(payload2);

            expect(service.getSocketIdFromPlayerId(payload.gameId, payload.playerId)).toBe(payload.socketId);
            expect(service.getSocketIdFromPlayerId(payload2.gameId, payload2.playerId)).toBe(payload2.socketId);
        });
    });

    describe('Kick permissions and side effects (kickPlayer)', () => {
        let host: PlayerDto;
        let player: PlayerDto;
        let hostJoined: PlayerJoinedGameRoomPayload;
        let playerJoined: PlayerJoinedGameRoomPayload;

        beforeEach(async () => {
            host = await service.createPlayer({ ...GameTestHelper.mockPlayerInfo, name: MOCK_HOST_NAME }, true);
            player = await service.createPlayer(
                { ...GameTestHelper.mockPlayerInfo, name: MOCK_PLAYER_NAME, avatarIndex: MOCK_ALT_AVATAR_INDEX },
                false,
            );

            hostJoined = { socketId: MOCK_HOST_SOCKET_ID, gameId: MOCK_KICK_GAME_ID, playerId: host.id };
            playerJoined = { socketId: MOCK_PLAYER_SOCKET_ID, gameId: MOCK_KICK_GAME_ID, playerId: player.id };

            service.handlePlayerJoinedGameRoom(hostJoined);
            service.handlePlayerJoinedGameRoom(playerJoined);
        });

        it('should not allow non-host to kick players', async () => {
            await expect(service.kickPlayer([host, player], playerJoined.socketId, player.id)).rejects.toEqual({
                type: ErrorType.Forbidden,
                message: ONLY_HOST_CAN_KICK_MESSAGE,
            });

            expect(socketEmitService.emitClosedGameRoom).not.toHaveBeenCalled();
        });

        it('should not allow host to kick self', async () => {
            await expect(service.kickPlayer([host, player], hostJoined.socketId, host.id)).rejects.toEqual({
                type: ErrorType.Forbidden,
                message: HOST_CANNOT_KICK_SELF_MESSAGE,
            });

            expect(socketEmitService.emitClosedGameRoom).not.toHaveBeenCalled();
        });

        it('should reject if kicked player not found', async () => {
            await expect(service.kickPlayer([host, player], hostJoined.socketId, MOCK_UNKNOWN_PLAYER_ID)).rejects.toEqual({
                type: ErrorType.NotFound,
                message: KICKED_PLAYER_NOT_FOUND_MESSAGE,
            });

            expect(socketEmitService.emitClosedGameRoom).not.toHaveBeenCalled();
        });

        it('should reject if requester not found', async () => {
            await expect(service.kickPlayer([host, player], MOCK_UNKNOWN_SOCKET_ID, player.id)).rejects.toEqual({
                type: ErrorType.Forbidden,
                message: UNAUTHORIZED_REQUEST_MESSAGE,
            });

            expect(socketEmitService.emitClosedGameRoom).not.toHaveBeenCalled();
        });

        it('should emit ClosedGameRoom signal exactly once when kicking player', async () => {
            await service.kickPlayer([host, player], hostJoined.socketId, player.id);

            expect(socketEmitService.emitClosedGameRoom).toHaveBeenCalledTimes(1);
            expect(socketEmitService.emitClosedGameRoom).toHaveBeenCalledWith(playerJoined.socketId, hostJoined.gameId, {
                reason: PLAYER_KICKED_MESSAGE,
            });
        });

        it('should return the kicked player', async () => {
            const kicked = await service.kickPlayer([host, player], hostJoined.socketId, player.id);

            expect(kicked.id).toBe(player.id);
            expect(kicked.name).toBe(player.name);
        });

        it('should remove player socket after kicking and emit signal', async () => {
            await service.kickPlayer([host, player], hostJoined.socketId, player.id);

            expect(socketEmitService.emitClosedGameRoom).toHaveBeenCalledTimes(1);
            expect(service.getPlayerAndGameFromSocketId(playerJoined.socketId)).toBeNull();
        });

        it('should not emit signal when non-host attempts kick', async () => {
            await expect(service.kickPlayer([host, player], playerJoined.socketId, player.id)).rejects.toEqual({
                type: ErrorType.Forbidden,
                message: ONLY_HOST_CAN_KICK_MESSAGE,
            });

            expect(socketEmitService.emitClosedGameRoom).not.toHaveBeenCalled();
        });
    });
});
