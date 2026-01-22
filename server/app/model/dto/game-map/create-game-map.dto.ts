import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsEmpty, IsEnum, IsNotEmpty, IsOptional, IsString, ValidateNested } from 'class-validator';
import { MapSize } from '@app/model/enum/map-size.enum';
import { GameType } from '@app/model/enum/game-type.enum';
import { TileTypes } from '@app/model/enum/tile-types.enum';
import { Type } from 'class-transformer';
import { Coordinate } from '@app/model/type/coordinate.type';
import { CoordinateDto } from '@app/model/dto/coordinate/coordinate.dto';

class TileRow {
    @IsArray()
    @IsEnum(TileTypes, { each: true })
    row: TileTypes[];
}

export class CreateGameMapDto {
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
    @IsEnum(MapSize)
    mapSize: MapSize;

    @ApiProperty()
    @IsNotEmpty()
    @IsEnum(GameType)
    gameType: GameType;

    @ApiProperty()
    @IsNotEmpty()
    @IsBoolean()
    visibility: boolean;

    @ApiProperty()
    @IsNotEmpty()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => TileRow)
    tiles: TileTypes[][];

    @ApiProperty()
    @IsNotEmpty()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => CoordinateDto)
    startPoints: Coordinate[];

    /* Backend managed field */
    @IsOptional()
    @IsEmpty()
    lastModified?: Date;
}
