import { IsInt, IsNotEmpty, Min } from 'class-validator';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class CoordinateDto implements Coordinate {
    @ApiProperty()
    @IsNotEmpty({ message: 'La coordonnée x ne doit pas être vide.' })
    @IsInt({ message: 'La coordonnée x doit être un entier.' })
    @Min(0, { message: 'La coordonnée x doit être un entier positif.' })
    @Expose()
    public x: number;

    @ApiProperty()
    @IsNotEmpty({ message: 'La coordonnée y ne doit pas être vide.' })
    @IsInt({ message: 'La coordonnée y doit être un entier.' })
    @Min(0, { message: 'La coordonnée y doit être un entier positif.' })
    @Expose()
    public y: number;
}
