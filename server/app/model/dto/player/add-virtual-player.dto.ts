import { GameStyle } from '@common/enum/game-style.enum';
import { AddVirtualPlayerRequest } from '@common/interface/game.interface';
import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsEnum } from 'class-validator';

export class AddVirtualPlayerDto implements AddVirtualPlayerRequest {
    @ApiProperty({ enum: GameStyle })
    @IsEnum(GameStyle, {
        message: "Le profil du joueur virtuel doit être une valeur valide de l'énumération GameStyle.",
    })
    @Expose()
    style: GameStyle;
}
