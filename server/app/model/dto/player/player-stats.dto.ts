import { GameStyle } from '@common/enum/game-style.enum';
import { PlayerStats } from '@common/interface/player.interface';
import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsEnum, IsInt, IsPositive, Max, Min } from 'class-validator';

const MAX_PERCENTAGE = 100;

export class PlayerStatsDto implements PlayerStats {
    @ApiProperty()
    @IsInt({ message: 'La vie maximale doit être un entier.' })
    @IsPositive({ message: 'La vie maximale doit être un entier positif.' })
    @Expose()
    health: number;

    @ApiProperty()
    @IsInt({ message: 'La vitesse doit être un entier.' })
    @IsPositive({ message: 'La vitesse doit être un entier positif.' })
    @Expose()
    speed: number;

    @ApiProperty()
    @IsInt({ message: "L'attaque doit être un entier." })
    @IsPositive({ message: "L'attaque doit être un entier positif." })
    @Expose()
    attack: number;

    @ApiProperty()
    @IsInt({ message: 'La défense doit être un entier.' })
    @IsPositive({ message: 'La défense doit être un entier positif.' })
    @Expose()
    defense: number;

    @ApiProperty()
    @IsEnum(GameStyle, { message: "Le style de jeu doit être une valeur valide de l'énumération GameStyle." })
    @Expose()
    style: GameStyle;

    @ApiProperty()
    @IsInt({ message: 'Le nombre de tours doit être un entier.' })
    @Min(0, { message: 'Le nombre de tours doit être supérieur ou égal à 0.' })
    @Expose()
    numberOfTurns: number;

    @ApiProperty()
    @IsInt({ message: 'Le nombre de combats doit être un entier.' })
    @Min(0, { message: 'Le nombre de combats doit être supérieur ou égal à 0.' })
    @Expose()
    numberOfBattles: number;

    @ApiProperty()
    @IsInt({ message: 'Le nombre de combats gagnés doit être un entier.' })
    @Min(0, { message: 'Le nombre de combats gagnés doit être supérieur ou égal à 0.' })
    @Expose()
    numberOfBattlesWon: number;

    @ApiProperty()
    @IsInt({ message: 'Le nombre de combats perdus doit être un entier.' })
    @Min(0, { message: 'Le nombre de combats perdus doit être supérieur ou égal à 0.' })
    @Expose()
    numberOfBattlesLost: number;

    @ApiProperty()
    @IsInt({ message: 'La vie perdue totale doit être un entier.' })
    @Min(0, { message: 'La vie perdue totale doit être supérieure ou égale à 0.' })
    @Expose()
    totalHealthLost: number;

    @ApiProperty()
    @IsInt({ message: 'Les dégâts totaux infligés doivent être un entier.' })
    @Min(0, { message: 'Les dégâts totaux infligés doivent être supérieurs ou égaux à 0.' })
    @Expose()
    totalDamageDealt: number;

    @ApiProperty()
    @IsInt({ message: 'Le pourcentage de tuiles visitées doit être un entier.' })
    @Min(0, { message: 'Le pourcentage de tuiles visitées doit être supérieur ou égal à 0.' })
    @Max(MAX_PERCENTAGE, { message: `Le pourcentage de tuiles visitées doit être inférieur ou égal à ${MAX_PERCENTAGE}.` })
    @Expose()
    visitedTilesPercentage: number;
}
