import { PlayerInfoDto } from '@app/model/dto/player/player-info.dto';
import { Player, TeamNumber } from '@common/interface/player.interface';
import { TEAM_VALUES } from '@common/player-team.constants';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import { IsBoolean, IsIn, IsOptional } from 'class-validator';
import { PlayerStateDto } from './player-state.dto';

export class PlayerDto extends PlayerInfoDto implements Player {
    @ApiProperty()
    @Type(() => PlayerStateDto)
    @Expose()
    state: PlayerStateDto;

    @ApiProperty()
    @IsBoolean({ message: 'Le champ isHost doit être un booléen.' })
    @Expose()
    isHost: boolean;

    @ApiPropertyOptional({ enum: TEAM_VALUES })
    @IsOptional()
    @IsIn(TEAM_VALUES, { message: "L'équipe doit être 0 ou 1." })
    @Expose()
    team?: TeamNumber;
}
