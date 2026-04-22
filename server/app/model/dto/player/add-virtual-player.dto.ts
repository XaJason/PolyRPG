import { VirtualPlayerType } from '@common/enum/virtual-player-type.enum';
import { AddVirtualPlayerRequest } from '@common/interface/game.interface';
import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsEnum } from 'class-validator';

export class AddVirtualPlayerDto implements AddVirtualPlayerRequest {
    @ApiProperty({ enum: VirtualPlayerType })
    @IsEnum(VirtualPlayerType, {
        message: "The virtual player type must be a valid value of the VirtualPlayerType enumeration.",
    })
    @Expose()
    virtualPlayerType: VirtualPlayerType;
}
