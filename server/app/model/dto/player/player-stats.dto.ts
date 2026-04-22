import { PlayerStats } from '@common/interface/player.interface';
import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsInt, IsNumber, Max, Min } from 'class-validator';

const MAX_PERCENTAGE = 100;

export class PlayerStatsDto implements PlayerStats {
    @ApiProperty()
    @IsInt({ message: 'The number of turns must be an integer.' })
    @Min(0, { message: 'The number of turns must be greater than or equal to 0.' })
    @Expose()
    numberOfTurns: number;

    @ApiProperty()
    @IsInt({ message: 'The number of combats must be an integer.' })
    @Min(0, { message: 'The number of combats must be greater than or equal to 0.' })
    @Expose()
    numberOfBattles: number;

    @ApiProperty()
    @IsInt({ message: 'The number of combats won must be an integer.' })
    @Min(0, { message: 'The number of combats won must be greater than or equal to 0.' })
    @Expose()
    numberOfBattlesWon: number;

    @ApiProperty()
    @IsInt({ message: 'The number of combats lost must be an integer.' })
    @Min(0, { message: 'The number of combats lost must be greater than or equal to 0.' })
    @Expose()
    numberOfBattlesLost: number;

    @ApiProperty()
    @IsInt({ message: 'The total lost health must be an integer.' })
    @Min(0, { message: 'The total lost health must be greater than or equal to 0.' })
    @Expose()
    totalHealthLost: number;

    @ApiProperty()
    @IsInt({ message: 'The total damage dealt must be an integer.' })
    @Min(0, { message: 'The total damage dealt must be greater than or equal to 0.' })
    @Expose()
    totalDamageDealt: number;

    @ApiProperty()
    @IsNumber({}, { message: 'The percentage of visited tiles must be a number.' })
    @Min(0, { message: 'The percentage of visited tiles must be greater than or equal to 0.' })
    @Max(MAX_PERCENTAGE, { message: `The percentage of visited tiles must be less than or equal to ${MAX_PERCENTAGE}.` })
    @Expose()
    visitedTilesPercentage: number;
}
