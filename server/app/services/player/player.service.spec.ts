/**
 * AI-generated: Test strategy comments generated with AI assistance, reviewed and validated.
 *
 * TEST STRATEGY
 * Validation category: Server service logic
 *
 * Edge cases tested:
 * - createPlayer with invalid player info (e.g., empty name)
 * - generatePlayerId produces unique and valid UUIDs
 */
import { Test, TestingModule } from '@nestjs/testing';
import { PlayerService } from '@app/services/player/player.service';
import { ErrorType } from '@common/enum/error-type.enum';
import { isUUID } from 'class-validator';
import { GameTestHelper } from '@common/game.test-helper';
import { PLAYER_ACTIONS_PER_TURN } from '@common/constants';

import * as classTransformer from 'class-transformer';
import * as classValidator from 'class-validator';
import { PlayerInfoDto } from '@app/model/dto/player/player-info.dto';
import { NewPlayerInfoDto } from '@app/model/dto/player/new-player-info.dto';
import { PlayerDto } from '@app/model/dto/player/player.dto';

describe('PlayerService', () => {
    let service: PlayerService;
    let plainToInstance: jest.SpyInstance<typeof classTransformer.plainToInstance>;
    let validate: jest.SpyInstance<typeof classValidator.validate>;

    beforeEach(async () => {
        const module: TestingModule = await Test.createTestingModule({
            providers: [PlayerService],
        }).compile();

        service = module.get<PlayerService>(PlayerService);
        plainToInstance = jest.spyOn(classTransformer, 'plainToInstance') as unknown as jest.SpyInstance<typeof classTransformer.plainToInstance>;
        validate = jest.spyOn(classValidator, 'validate') as unknown as jest.SpyInstance<typeof classValidator.validate>;

        jest.clearAllMocks();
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
            const playerInfo = { ...GameTestHelper.mockPlayerInfo, name: '' } as PlayerInfoDto; // Invalid name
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

        it('should return validation error if player name is taken', async () => {
            player2.name = player1.name;
            const result = await service.canInsertPlayer(player2, [player1]);
            expect(result).toMatchObject({
                type: ErrorType.Validation,
                messages: expect.arrayContaining([expect.stringContaining(PlayerService.playerNameTakenMessage)]),
            });
        });

        it('should return validation error if avatar index is taken', async () => {
            player2.avatarIndex = player1.avatarIndex;
            const result = await service.canInsertPlayer(player2, [player1]);
            expect(result).toMatchObject({
                type: ErrorType.Validation,
                messages: expect.arrayContaining([expect.stringContaining(PlayerService.playerAvatarTakenMessage)]),
            });
        });

        it('should return internal error if player ID is duplicate', async () => {
            const result = await service.canInsertPlayer(player1, [player1]);
            expect(result).toMatchObject({
                type: ErrorType.Internal,
                message: expect.stringContaining(PlayerService.playerIdDuplicateMessage),
            });
        });

        it('should return multiple validation errors if both name and avatar index are taken', async () => {
            player2.name = player1.name;
            player2.avatarIndex = player1.avatarIndex;
            const result = await service.canInsertPlayer(player2, [player1]);
            expect(result).toMatchObject({
                type: ErrorType.Validation,
                messages: expect.arrayContaining([
                    expect.stringContaining(PlayerService.playerNameTakenMessage),
                    expect.stringContaining(PlayerService.playerAvatarTakenMessage),
                ]),
            });
        });
    });
});
