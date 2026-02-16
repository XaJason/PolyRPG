import { PlayerInfoDto } from '@app/model/dto/player/player-info.dto';
import { PlayerStateDto } from '@app/model/dto/player/player-state.dto';
import { PlayerStatsDto } from '@app/model/dto/player/player-stats.dto';
import { PlayerDto } from '@app/model/dto/player/player.dto';
import { PLAYER_ACTIONS_PER_TURN } from '@common/constants';
import { ErrorType } from '@common/enum/error-type.enum';
import { Injectable } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { randomUUID } from 'crypto';

@Injectable()
export class PlayerService {
    generatePlayerId(): string {
        return randomUUID();
    }

    async createPlayer(playerInfo: PlayerInfoDto, isHost: boolean = false): Promise<PlayerDto> {
        playerInfo = plainToInstance(PlayerInfoDto, playerInfo, { excludeExtraneousValues: true });
        const dtoErrors = await validate(playerInfo);
        if (dtoErrors.length > 0) {
            return Promise.reject({
                type: ErrorType.Validation,
                message: `Invalid player info: ${dtoErrors.map((e) => Object.values(e.constraints || {}).join(', ')).join('; ')}`,
            });
        }

        const playerId = this.generatePlayerId();
        const state = this.getBlankPlayerState(playerInfo.stats);
        return {
            ...playerInfo,
            id: playerId,
            isHost,
            state,
        };
    }

    getBlankPlayerState(playerStats: PlayerStatsDto): PlayerStateDto {
        return {
            remainingHealth: playerStats.health,
            remainingMoves: playerStats.speed,
            remainingActions: PLAYER_ACTIONS_PER_TURN,
            numberOfBattlesWon: 0,
        };
    }
}
