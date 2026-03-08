import { Player } from '@common/interface/player.interface';
import { PlayerInfoDto } from '@app/model/dto/player/player-info.dto';
import { ApiProperty } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import { PlayerStateDto } from './player-state.dto';
import { IsBoolean } from 'class-validator';

export class PlayerDto extends PlayerInfoDto implements Player {
    @ApiProperty()
    @Type(() => PlayerStateDto)
    @Expose()
    public state: PlayerStateDto;

    @ApiProperty()
    @IsBoolean({ message: 'Le champ isHost doit être un booléen.' })
    @Expose()
    public isHost: boolean;
}
