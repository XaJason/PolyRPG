import { IsNotEmpty, IsNumber } from 'class-validator';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Expose } from 'class-transformer';

export class CoordinateDto implements Coordinate {
    @IsNotEmpty()
    @IsNumber()
    @Expose()
    x: number;

    @IsNotEmpty()
    @IsNumber()
    @Expose()
    y: number;
}
