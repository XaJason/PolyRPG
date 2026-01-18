import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsEnum, IsNotEmpty, IsString, ValidateNested } from 'class-validator';
import { MapSize } from '@app/model/enum/map-size.enum';
import { GameType } from '@app/model/enum/game-type.enum';
import { TileTypes } from '@app/model/enum/tile-types.enum';
import { Type } from 'class-transformer';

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
    startPoints: number[][];
}
