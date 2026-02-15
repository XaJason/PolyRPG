import { PlayerInfoDto } from '@app/model/dto/player/player-info.dto';
import { PlayerStateDto } from '@app/model/dto/player/player-state.dto';
import { PlayerStatsDto } from '@app/model/dto/player/player-stats.dto';
import { PlayerDto } from '@app/model/dto/player/player.dto';
import { PLAYER_ACTIONS_PER_TURN } from '@common/constants';
import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';

@Injectable()
export class PlayerService {
    generatePlayerId(): string {
        return randomUUID();
    }

    createPlayer(playerInfo: PlayerInfoDto, isHost: boolean = false): PlayerDto {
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
