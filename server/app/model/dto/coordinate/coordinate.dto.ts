import { IsInt, IsNotEmpty } from 'class-validator';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class CoordinateDto implements Coordinate {
    @ApiProperty()
    @IsNotEmpty()
    @IsInt()
    @Expose()
    x: number;

    @ApiProperty()
    @IsNotEmpty()
    @IsInt()
    @Expose()
    y: number;
}
