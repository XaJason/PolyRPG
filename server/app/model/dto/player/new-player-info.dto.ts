import { OmitType } from '@nestjs/swagger';
import { Exclude } from 'class-transformer';
import { PlayerInfoDto } from './player-info.dto';

export class NewPlayerInfoDto extends OmitType(PlayerInfoDto, ['id', 'stats', 'isVirtual'] as const) {
    @Exclude()
    id: string;

    @Exclude()
    isVirtual: boolean;
}
