import { GameStyle } from '@common/enum/game-style.enum';
import { PlayerStats } from '@common/interface/player.interface';
import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsEnum, IsInt, IsPositive } from 'class-validator';

export class PlayerStatsDto implements PlayerStats {
    @ApiProperty()
    @IsInt({ message: 'La vie maximale doit être un entier.' })
    @IsPositive({ message: 'La vie maximale doit être un entier positif.' })
    @Expose()
    public health: number;

    @ApiProperty()
    @IsInt({ message: 'La vitesse doit être un entier.' })
    @IsPositive({ message: 'La vitesse doit être un entier positif.' })
    @Expose()
    public speed: number;

    @ApiProperty()
    @IsInt({ message: "L'attaque doit être un entier." })
    @IsPositive({ message: "L'attaque doit être un entier positif." })
    @Expose()
    public attack: number;

    @ApiProperty()
    @IsInt({ message: 'La défense doit être un entier.' })
    @IsPositive({ message: 'La défense doit être un entier positif.' })
    @Expose()
    public defense: number;

    @ApiProperty()
    @IsEnum(GameStyle, { message: "Le style de jeu doit être une valeur valide de l'énumération GameStyle." })
    @Expose()
    public style: GameStyle;
}
