import { NewPlayerInfoDto } from '@app/model/dto/player/new-player-info.dto';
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
    private generatePlayerId(): string {
        return randomUUID();
    }

    async createPlayer(newPlayerInfo: NewPlayerInfoDto, isHost: boolean = false): Promise<PlayerDto> {
        newPlayerInfo = plainToInstance(NewPlayerInfoDto, newPlayerInfo, { excludeExtraneousValues: true });
        const dtoErrors = await validate(newPlayerInfo);
        if (dtoErrors.length > 0) {
            return Promise.reject({
                type: ErrorType.Validation,
                message: dtoErrors.map((e) => Object.values(e.constraints || {}).join(', ')).join('; '),
            });
        }

        const playerId = this.generatePlayerId();
        const state = this.getBlankPlayerState(newPlayerInfo.stats);
        return {
            ...newPlayerInfo,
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
