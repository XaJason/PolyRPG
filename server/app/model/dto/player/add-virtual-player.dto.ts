import { VirtualPlayerType } from '@common/enum/virtual-player-type.enum';
import { AddVirtualPlayerRequest } from '@common/interface/game.interface';
import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsEnum } from 'class-validator';

export class AddVirtualPlayerDto implements AddVirtualPlayerRequest {
    @ApiProperty({ enum: VirtualPlayerType })
    @IsEnum(VirtualPlayerType, {
        message: "Le type du joueur virtuel doit être une valeur valide de l'énumération VirtualPlayerType.",
    })
    @Expose()
    virtualPlayerType: VirtualPlayerType;
}
