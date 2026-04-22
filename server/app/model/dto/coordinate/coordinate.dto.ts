import { IsInt, IsNotEmpty, Min } from 'class-validator';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class CoordinateDto implements Coordinate {
    @ApiProperty()
    @IsNotEmpty({ message: 'The x coordinate must not be empty.' })
    @IsInt({ message: 'The x coordinate must be an integer.' })
    @Min(0, { message: 'The x coordinate must be a positive integer.' })
    @Expose()
    x: number;

    @ApiProperty()
    @IsNotEmpty({ message: 'The y coordinate must not be empty.' })
    @IsInt({ message: 'The y coordinate must be an integer.' })
    @Min(0, { message: 'The y coordinate must be a positive integer.' })
    @Expose()
    y: number;
}
