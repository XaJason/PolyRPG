import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsEmpty, IsEnum, IsNotEmpty, IsOptional, IsString, ValidateNested } from 'class-validator';
import { TileType } from '@common/enum/tile-type.enum';
import { CreateGameMapDto } from '@app/model/dto/game-map/create-game-map.dto';
import { Type } from 'class-transformer';
import { Coordinate } from '@common/interface/coordinate.interface';
import { CoordinateDto } from '@app/model/dto/coordinate/coordinate.dto';
import { GameMap } from '@common/interface/game-map.interface';

class TileRow {
    @IsArray()
    @IsEnum(TileType, { each: true })
    row: TileType[];
}

export class GameMapDto extends CreateGameMapDto implements GameMap {
    @ApiProperty()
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
    @ValidateNested({ each: true })
    @Type(() => TileRow)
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
    flags: Coordinate[];

    @ApiProperty({ required: false })
    @IsOptional()
    @IsString()
    previewImage?: string;

    /* Backend managed field */
    @IsOptional()
    @IsEmpty()
    lastModified?: Date;
}
