import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsEmpty, IsNotEmpty, IsOptional, IsString, ValidateNested } from 'class-validator';
import { TileType } from '@common/enum/tile-type.enum';
import { CreateGameMapDto } from '@app/model/dto/game-map/create-game-map.dto';
import { Type } from 'class-transformer';
import { Coordinate } from '@common/interface/coordinate.interface';
import { CoordinateDto } from '@app/model/dto/coordinate/coordinate.dto';
import { GameMap } from '@common/interface/game-map.interface';
import { IsTileMatrix } from '@app/model/validator/is-tile-matrix.validator';

export class GameMapDto extends CreateGameMapDto implements GameMap {
    @ApiProperty()
    @IsNotEmpty()
    @IsString()
    id: string;

    @ApiProperty()
    @IsNotEmpty()
    @IsString()
    name: string;

    @ApiProperty()
    @IsNotEmpty()
    @IsString()
    description: string;

    @ApiProperty()
    @IsNotEmpty()
    @IsBoolean()
    visibility: boolean;

    @ApiProperty()
    @IsNotEmpty()
    @IsArray()
    @IsTileMatrix()
    tiles: TileType[][];

    @ApiProperty()
    @IsNotEmpty()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => CoordinateDto)
    startPoints: Coordinate[];

    @ApiProperty({ required: false })
    @IsOptional()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => CoordinateDto)
    flags?: Coordinate[];

    /* Backend managed field */
    @IsOptional()
    @IsEmpty()
    lastModified?: Date;
}
