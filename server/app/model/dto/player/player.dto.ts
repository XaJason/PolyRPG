import { Player } from '@common/interface/player.interface';
import { PlayerInfoDto } from '@app/model/dto/player/player-info.dto';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import { PlayerStateDto } from './player-state.dto';
import { IsBoolean, IsIn, IsOptional } from 'class-validator';

export class PlayerDto extends PlayerInfoDto implements Player {
    @ApiProperty()
    @Type(() => PlayerStateDto)
    @Expose()
    state: PlayerStateDto;

    @ApiProperty()
    @IsBoolean({ message: 'Le champ isHost doit être un booléen.' })
    @Expose()
    isHost: boolean;

    @ApiPropertyOptional({ enum: [0, 1] })
    @IsOptional()
    @IsIn([0, 1], { message: "L'équipe doit être 0 ou 1." })
    @Expose()
    team?: 0 | 1;
}
