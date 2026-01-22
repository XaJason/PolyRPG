import { Coordinate } from '@common/interface/coordinate.interface';
import { IsNotEmpty, IsNumber } from 'class-validator';
import { Coordinate } from '@common/interface/coordinate.interface';

export class CoordinateDto implements Coordinate {
    @IsNotEmpty()
    @IsNumber()
    x: number;

    @IsNotEmpty()
    @IsNumber()
    y: number;
}
