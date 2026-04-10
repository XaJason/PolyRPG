import { GameStats } from '@common/interface/game.interface';
import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsInt, IsNumber, Max, Min } from 'class-validator';

const MAX_PERCENTAGE = 100;

export class GameStatsDto implements GameStats {
    @ApiProperty()
    @IsInt({ message: 'La durée en secondes doit être un entier.' })
    @Min(0, { message: 'La durée en secondes doit être supérieure ou égale à 0.' })
    @Expose()
    durationInSeconds: number;

    @ApiProperty()
    @IsNumber({}, { message: 'Le pourcentage de sanctuaires utilisés doit être un nombre.' })
    @Min(0, { message: 'Le pourcentage de sanctuaires utilisés doit être supérieur ou égal à 0.' })
    @Max(MAX_PERCENTAGE, { message: `Le pourcentage de sanctuaires utilisés doit être inférieur ou égal à ${MAX_PERCENTAGE}.` })
    @Expose()
    usedSanctuariesPercentage: number;

    @ApiProperty()
    @IsNumber({}, { message: 'Le pourcentage de portes utilisées doit être un nombre.' })
    @Min(0, { message: 'Le pourcentage de portes utilisées doit être supérieur ou égal à 0.' })
    @Max(MAX_PERCENTAGE, { message: `Le pourcentage de portes utilisées doit être inférieur ou égal à ${MAX_PERCENTAGE}.` })
    @Expose()
    usedDoorsPercentage: number;

    @ApiProperty()
    @IsInt({ message: 'Le nombre de porteurs du drapeau doit être un entier.' })
    @Min(0, { message: 'Le nombre de porteurs du drapeau doit être supérieur ou égal à 0.' })
    @Expose()
    flagHoldersCount: number;

    @ApiProperty()
    @IsNumber({}, { message: 'Le pourcentage global de tuiles visitées doit être un nombre.' })
    @Min(0, { message: 'Le pourcentage global de tuiles visitées doit être supérieur ou égal à 0.' })
    @Max(MAX_PERCENTAGE, { message: `Le pourcentage global de tuiles visitées doit être inférieur ou égal à ${MAX_PERCENTAGE}.` })
    @Expose()
    globalVisitedTilesPercentage: number;
}
