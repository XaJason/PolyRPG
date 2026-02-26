import { NewPlayerInfoDto } from '@app/model/dto/player/new-player-info.dto';
import { PlayerStateDto } from '@app/model/dto/player/player-state.dto';
import { PlayerStatsDto } from '@app/model/dto/player/player-stats.dto';
import { PlayerDto } from '@app/model/dto/player/player.dto';
import { ErrorSchema } from '@app/model/schema/error.schema';
import { DtoHelper } from '@app/utils/dto-helper.util';
import { PLAYER_ACTIONS_PER_TURN } from '@common/constants';
import { ErrorType } from '@common/enum/error-type.enum';
import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';

@Injectable()
export class PlayerService {
    static readonly playerNameTakenMessage = 'Le nom de joueur est déjà pris dans ce jeu';
    static readonly playerAvatarTakenMessage = "L'avatar est déjà pris dans ce jeu";
    static readonly playerIdDuplicateMessage = 'Un joueur avec le même ID existe déjà dans ce jeu';

    private generatePlayerId(): string {
        return randomUUID();
    }

    async createPlayer(newPlayerInfo: NewPlayerInfoDto, isHost: boolean = false): Promise<PlayerDto> {
        newPlayerInfo = DtoHelper.toDto(NewPlayerInfoDto, newPlayerInfo);
        await DtoHelper.validateDto(newPlayerInfo);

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

    async canInsertPlayer(player: PlayerDto, list: PlayerDto[]): Promise<ErrorSchema | null> {
        player = DtoHelper.toDto(PlayerDto, player);
        await DtoHelper.validateDto(player);

        if (list.length === 0) return null;

        const messages: string[] = [];
        let hasNameCollision = false;
        let hasAvatarCollision = false;

        for (const p of list) {
            if (p.id === player.id) return { type: ErrorType.Internal, message: PlayerService.playerIdDuplicateMessage } as ErrorSchema;

            if (!hasNameCollision && p.name === player.name) {
                messages.push(PlayerService.playerNameTakenMessage);
                hasNameCollision = true;
            }

            if (!hasAvatarCollision && p.avatarIndex === player.avatarIndex) {
                messages.push(PlayerService.playerAvatarTakenMessage);
                hasAvatarCollision = true;
            }

            if (hasNameCollision && hasAvatarCollision) break;
        }

        return messages.length > 0
            ? ({
                  type: ErrorType.Validation,
                  messages,
              } as ErrorSchema)
            : null;
    }
}
