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
});
