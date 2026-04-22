import { GameStats } from '@common/interface/game.interface';
import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsInt, IsNumber, Max, Min } from 'class-validator';

const MAX_PERCENTAGE = 100;

export class GameStatsDto implements GameStats {
    @ApiProperty()
    @IsInt({ message: 'The duration in seconds must be an integer.' })
    @Min(0, { message: 'The duration in seconds must be greater than or equal to 0.' })
    @Expose()
    durationInSeconds: number;

    @ApiProperty()
    @IsNumber({}, { message: 'The percentage of sanctuaries used must be a number.' })
    @Min(0, { message: 'The percentage of sanctuaries used must be greater than or equal to 0.' })
    @Max(MAX_PERCENTAGE, { message: `The percentage of sanctuaries used must be less than or equal to ${MAX_PERCENTAGE}.` })
    @Expose()
    usedSanctuariesPercentage: number;

    @ApiProperty()
    @IsNumber({}, { message: 'The percentage of doors used must be a number.' })
    @Min(0, { message: 'The percentage of doors used must be greater than or equal to 0.' })
    @Max(MAX_PERCENTAGE, { message: `The percentage of doors used must be less than or equal to ${MAX_PERCENTAGE}.` })
    @Expose()
    usedDoorsPercentage: number;

    @ApiProperty()
    @IsInt({ message: 'The number of flag holders must be an integer.' })
    @Min(0, { message: 'The number of flag holders must be greater than or equal to 0.' })
    @Expose()
    flagHoldersCount: number;

    @ApiProperty()
    @IsNumber({}, { message: 'The global percentage of visited tiles must be a number.' })
    @Min(0, { message: 'The global percentage of visited tiles must be greater than or equal to 0.' })
    @Max(MAX_PERCENTAGE, { message: `The global percentage of visited tiles must be less than or equal to ${MAX_PERCENTAGE}.` })
    @Expose()
    globalVisitedTilesPercentage: number;
}
