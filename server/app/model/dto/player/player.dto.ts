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
    @IsBoolean({ message: 'The isHost field must be a boolean.' })
    @Expose()
    isHost: boolean;

    @ApiPropertyOptional({ enum: TEAM_VALUES })
    @IsOptional()
    @IsIn(TEAM_VALUES, { message: "The team must be 0 or 1." })
    @Expose()
    team?: TeamNumber;
}
