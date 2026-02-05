import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty, IsOptional, ValidateNested } from 'class-validator';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { Tile, MapTileObject } from '@common/interface/tile.interface';
import { Expose, Type } from 'class-transformer';
import { CoordinateDto } from '@app/model/dto/coordinate/coordinate.dto';
import { MapTileObjectType } from '@common/enum/map-object-type.enums';

export class MapTileObjectDto implements MapTileObject {
    @ApiProperty()
    @IsNotEmpty({ message: "Le type d'objet de carte ne doit pas être vide." })
    @IsEnum(MapTileObjectType, { message: `Le type d'objet de carte doit être une valeur valide de ${Object.values(MapTileObjectType).join(', ')}.` })
    @Expose()
    type: MapTileObjectType;

    @ApiProperty({ required: false })
    @IsOptional()
    @ValidateNested()
    @Type(() => CoordinateDto)
    @Expose()
    origin?: CoordinateDto;
}

export class TileDto implements Tile {
    @ApiProperty()
    @IsNotEmpty({ message: 'Le type de terrain ne doit pas être vide.' })
    @IsEnum(MapTerrainType, { message: `Le type de terrain doit être une valeur valide de ${Object.values(MapTerrainType).join(', ')}.` })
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
    @ValidateNested({ each: true, message: 'Chaque tuile doit être un objet de type TileDto.' })
    @Type(() => TileDto)
    @Expose()
    tiles: TileDto[];
}
