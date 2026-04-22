import { GameStyle } from '@common/enum/game-style.enum';
import { PlayerSpecs } from '@common/interface/player.interface';
import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsEnum, IsInt, IsPositive } from 'class-validator';

export class PlayerSpecsDto implements PlayerSpecs {
    @ApiProperty()
    @IsInt({ message: 'The max health must be an integer.' })
    @IsPositive({ message: 'The max health must be a positive integer.' })
    @Expose()
    health: number;

    @ApiProperty()
    @IsInt({ message: 'The speed must be an integer.' })
    @IsPositive({ message: 'The speed must be a positive integer.' })
    @Expose()
    speed: number;

    @ApiProperty()
    @IsInt({ message: "The attack must be an integer." })
    @IsPositive({ message: "The attack must be a positive integer." })
    @Expose()
    attack: number;

    @ApiProperty()
    @IsInt({ message: 'The defense must be an integer.' })
    @IsPositive({ message: 'The defense must be a positive integer.' })
    @Expose()
    defense: number;

    @ApiProperty()
    @IsEnum(GameStyle, { message: "The game style must be a valid value of the GameStyle enumeration." })
    @Expose()
    style: GameStyle;
}
