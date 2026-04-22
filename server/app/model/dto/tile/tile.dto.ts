import { CoordinateDto } from '@app/model/dto/coordinate/coordinate.dto';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { MapObject, Tile } from '@common/interface/tile.interface';
import { ApiProperty } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import { IsEnum, IsNotEmpty, IsNumber, IsOptional, Min, ValidateNested } from 'class-validator';

export class MapTileObjectDto implements MapObject {
    @ApiProperty()
    @IsNotEmpty({ message: "The map object type must not be empty." })
    @IsEnum(MapObjectType, { message: `The map object type must be a valid value of ${Object.values(MapObjectType).join(', ')}.` })
    @Expose()
    type: MapObjectType;

    @ApiProperty({ required: false })
    @IsOptional()
    @ValidateNested()
    @Type(() => CoordinateDto)
    @Expose()
    origin?: CoordinateDto;

    @ApiProperty()
    @IsNotEmpty({ message: "The object cooldown value must not be empty." })
    @IsNumber({}, { message: "The object cooldown value must be a number." })
    @Min(0, { message: "The object cooldown value must be greater than or equal to 0." })
    @IsOptional()
    @Expose()
    cooldown: number = 0;
}

export class TileDto implements Tile {
    @ApiProperty()
    @IsNotEmpty({ message: 'The terrain type must not be empty.' })
    @IsEnum(MapTerrainType, { message: `The terrain type must be a valid value of ${Object.values(MapTerrainType).join(', ')}.` })
    @Expose()
    terrainType: MapTerrainType;

    @ApiProperty({ required: false })
    @IsOptional()
    @ValidateNested()
    @Type(() => MapTileObjectDto)
    @Expose()
    object?: MapTileObjectDto;
}

export class TileRowDto {
    @ApiProperty()
    @ValidateNested({ each: true, message: 'Each tile must be a TileDto object.' })
    @Type(() => TileDto)
    @Expose()
    tiles: TileDto[];
}
