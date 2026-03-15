/**
 * AI-generated: Test strategy comments generated with AI assistance, reviewed and validated.
 *
 * TEST STRATEGY
 * Validation category: Server service logic
 *
 * Edge cases tested:
 * - createPlayer with invalid player info (e.g., empty name)
 * - generatePlayerId produces unique and valid UUIDs
 * - Socket management: Add, retrieve, remove player sockets
 * - Signal emission on socket remove and for kicked players
 * - Authorization checks: Only hosts can kick players, cannot kick self
 */
import { GameTestHelper } from '@app/game.test-helper';
import { PLAYER_ACTIONS_PER_TURN } from '@app/constants/game-logic.constants';
import { ErrorType } from '@common/enum/error-type.enum';
import { Test, TestingModule } from '@nestjs/testing';
import { isUUID } from 'class-validator';

import {
    HOST_CANNOT_KICK_SELF_MESSAGE,
    KICKED_PLAYER_NOT_FOUND_MESSAGE,
    ONLY_HOST_CAN_KICK_MESSAGE,
    PLAYER_AVATAR_TAKEN_MESSAGE,
    PLAYER_ID_DUPLICATE_MESSAGE,
    PLAYER_KICKED_MESSAGE,
} from '@app/constants/player-errors.constants';
import { UNAUTHORIZED_REQUEST_MESSAGE } from '@app/constants/error.constants';
import { NewPlayerInfoDto } from '@app/model/dto/player/new-player-info.dto';
import { PlayerInfoDto } from '@app/model/dto/player/player-info.dto';
import { PlayerDto } from '@app/model/dto/player/player.dto';
import { PlayerJoinedGameRoomPayload } from '@app/model/schema/events/domain-event-payloads.interface';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import * as classTransformer from 'class-transformer';
import * as classValidator from 'class-validator';

describe('PlayerService', () => {
    let service: PlayerService;
    let plainToInstance: jest.SpyInstance<typeof classTransformer.plainToInstance>;
    let validate: jest.SpyInstance<typeof classValidator.validate>;
    let socketEmitService: jest.Mocked<SocketEmitService>;

    const createJoinedPayload = (overrides: Partial<PlayerJoinedGameRoomPayload> = {}): PlayerJoinedGameRoomPayload => ({
        socketId: 'socket-123',
        gameId: 'game-456',
        playerId: 'player-789',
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
        plainToInstance = jest.spyOn(classTransformer, 'plainToInstance') as unknown as jest.SpyInstance<typeof classTransformer.plainToInstance>;
        validate = jest.spyOn(classValidator, 'validate') as unknown as jest.SpyInstance<typeof classValidator.validate>;

        jest.clearAllMocks();
    });

    afterEach(() => {
        service['playerSocketIds'].clear();
        service['playerIdToSocketId'].clear();
    });

    it('should be defined', () => {
        expect(service).toBeDefined();
    });

    describe('generatePlayerId', () => {
        it('should generate a valid UUID', () => {
            const playerId = service['generatePlayerId']();
            expect(isUUID(playerId)).toBe(true);
        });
    });

    describe('createPlayer', () => {
        it.each([true, false])('should create a player with isHost=%s', async (isHost) => {
            const playerInfo = GameTestHelper.mockPlayerInfo as PlayerInfoDto;
            await expect(service.createPlayer(playerInfo, isHost)).resolves.toMatchObject({
                ...playerInfo,
                id: expect.any(String),
                isHost,
            });
        });

        it('should reject with validation error if player info is invalid', async () => {
            const playerInfo = { ...GameTestHelper.mockPlayerInfo, avatarIndex: -1 } as PlayerInfoDto; // Invalid avatarIndex
            await expect(service.createPlayer(playerInfo)).rejects.toMatchObject({
                type: ErrorType.Validation,
            });
            expect(plainToInstance).toHaveBeenCalledWith(NewPlayerInfoDto, playerInfo, { excludeExtraneousValues: true });
            expect(validate).toHaveBeenCalled();
        });

        it('should not have duplicate player IDs', async () => {
            const id1 = await service.createPlayer(GameTestHelper.mockPlayerInfo);
            const id2 = await service.createPlayer(GameTestHelper.mockPlayerInfo);
            expect(id1.id).not.toBe(id2.id);
        });
    });

    describe('getBlankPlayerState', () => {
        it('should return a blank player state based on player stats', () => {
            const playerStats = GameTestHelper.mockPlayerStats;
            const playerState = service.getBlankPlayerState(playerStats);
            expect(playerState).toEqual({
                remainingHealth: playerStats.health,
                remainingMoves: playerStats.speed,
                remainingActions: PLAYER_ACTIONS_PER_TURN,
                numberOfBattlesWon: 0,
            });
        });
    });

    describe('canInsertPlayer', () => {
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

        it('should return null if the player name is the same (names are resolved by GameStoreService)', async () => {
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

    describe('resolveUniqueName', () => {
        it('should return the desired name if no conflict exists', () => {
            const players = [{ ...GameTestHelper.mockPlayer, name: 'John Pork' }] as PlayerDto[];
            expect(service.resolveUniqueName('Islam Makachev', players)).toBe('Islam Makachev');
        });

        it('should append -2 when the desired name is already taken', () => {
            const players = [{ ...GameTestHelper.mockPlayer, name: 'Diddy' }] as PlayerDto[];
            expect(service.resolveUniqueName('Diddy', players)).toBe('Diddy-2');
        });

        it('should increment suffix when lower suffixes are taken', () => {
            const players = [
                { ...GameTestHelper.mockPlayer, name: 'LeBron James', id: 'p1' },
                { ...GameTestHelper.mockPlayer, name: 'LeBron James-2', id: 'p2' },
                { ...GameTestHelper.mockPlayer, name: 'LeBron James-3', id: 'p3' },
            ] as PlayerDto[];
            expect(service.resolveUniqueName('LeBron James', players)).toBe('LeBron James-4');
        });
    });

    describe('handlePlayerJoinedGameRoom', () => {
        it('should store player socket information when joining game room', () => {
            const payload = createJoinedPayload();

            service.handlePlayerJoinedGameRoom(payload);

            expect(service['playerSocketIds'].get(payload.socketId)).toEqual({ gameId: payload.gameId, playerId: payload.playerId });
            expect(service['playerIdToSocketId'].get(payload.playerId)).toBe(payload.socketId);
        });
    });

    describe('removePlayerSocket', () => {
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
            service.removePlayerSocket('non-existent-socket');

            expect(socketEmitService.emitPlayerDisconnected).not.toHaveBeenCalled();
        });

        it('should allow re-adding socket after removal', () => {
            service.removePlayerSocket(payload.socketId);

            const newPayload = createJoinedPayload({ gameId: 'game-789', playerId: 'player-new' });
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

    describe('getPlayerAndGameFromSocketId', () => {
        const payload = createJoinedPayload();

        beforeEach(() => {
            service.handlePlayerJoinedGameRoom(payload);
        });

        it('should return player info for existing socket', () => {
            const result = service.getPlayerAndGameFromSocketId(payload.socketId);

            expect(result).toEqual({ gameId: payload.gameId, playerId: payload.playerId });
        });

        it('should return null for non-existent socket', () => {
            const result = service.getPlayerAndGameFromSocketId('non-existent-socket');

            expect(result).toBeNull();
        });

        it('should return different players for different sockets', () => {
            const payload2 = createJoinedPayload({ socketId: 'socket-2', gameId: 'game-2', playerId: 'player-2' });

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

    describe('getSocketIdFromPlayerId', () => {
        const payload = createJoinedPayload();

        beforeEach(() => {
            service.handlePlayerJoinedGameRoom(payload);
        });

        it('should return socket ID for player in correct game', () => {
            const result = service.getSocketIdFromPlayerId(payload.gameId, payload.playerId);

            expect(result).toBe(payload.socketId);
        });

        it('should return null for non-existent player', () => {
            const result = service.getSocketIdFromPlayerId('game-456', 'non-existent-player');

            expect(result).toBeNull();
        });

        it('should return null if player is in different game', () => {
            const result = service.getSocketIdFromPlayerId('different-game', payload.playerId);

            expect(result).toBeNull();
        });

        it('should return correct socket for multiple players in same game', () => {
            const payload2 = createJoinedPayload({ socketId: 'socket-2', playerId: 'player-2' });

            service.handlePlayerJoinedGameRoom(payload2);

            expect(service.getSocketIdFromPlayerId(payload.gameId, payload.playerId)).toBe(payload.socketId);
            expect(service.getSocketIdFromPlayerId(payload2.gameId, payload2.playerId)).toBe(payload2.socketId);
        });
    });

    describe('kickPlayer', () => {
        let host: PlayerDto;
        let player: PlayerDto;
        let hostJoined: PlayerJoinedGameRoomPayload;
        let playerJoined: PlayerJoinedGameRoomPayload;

        beforeEach(async () => {
            host = await service.createPlayer({ ...GameTestHelper.mockPlayerInfo, name: 'HostPlayer' }, true);
            player = await service.createPlayer({ ...GameTestHelper.mockPlayerInfo, name: 'NormalPlayer', avatarIndex: 1 }, false);

            hostJoined = { socketId: 'host-socket', gameId: 'game-123', playerId: host.id };
            playerJoined = { socketId: 'player-socket', gameId: 'game-123', playerId: player.id };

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
            await expect(service.kickPlayer([host, player], hostJoined.socketId, 'non-existent-player')).rejects.toEqual({
                type: ErrorType.NotFound,
                message: KICKED_PLAYER_NOT_FOUND_MESSAGE,
            });

            expect(socketEmitService.emitClosedGameRoom).not.toHaveBeenCalled();
        });

        it('should reject if requester not found', async () => {
            await expect(service.kickPlayer([host, player], 'unknown-socket', player.id)).rejects.toEqual({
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
            jest.clearAllMocks();
            await expect(service.kickPlayer([host, player], playerJoined.socketId, player.id)).rejects.toEqual({
                type: ErrorType.Forbidden,
                message: ONLY_HOST_CAN_KICK_MESSAGE,
            });

            expect(socketEmitService.emitClosedGameRoom).not.toHaveBeenCalled();
        });
    });
});
