import { IsNotEmpty, IsNumber } from 'class-validator';

export class CoordinateDto {
    @IsNotEmpty()
    @IsNumber()
    x: number;

    @IsNotEmpty()
    @IsNumber()
    y: number;
}
