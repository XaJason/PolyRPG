import { CoordinateDto } from '@app/model/dto/coordinate/coordinate.dto';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { MapObject, Tile } from '@common/interface/tile.interface';
import { ApiProperty } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import { IsEnum, IsNotEmpty, IsNumber, IsOptional, Min, ValidateNested } from 'class-validator';

export class MapTileObjectDto implements MapObject {
    @ApiProperty()
    @IsNotEmpty({ message: "Le type d'objet de carte ne doit pas être vide." })
    @IsEnum(MapObjectType, { message: `Le type d'objet de carte doit être une valeur valide de ${Object.values(MapObjectType).join(', ')}.` })
    @Expose()
    type: MapObjectType;

    @ApiProperty({ required: false })
    @IsOptional()
    @ValidateNested()
    @Type(() => CoordinateDto)
    @Expose()
    origin?: CoordinateDto;

    @ApiProperty()
    @IsNotEmpty({ message: "La valeur de cooldown de l'objet ne doit pas être vide." })
    @IsNumber({}, { message: "La valeur de cooldown de l'objet doit être un nombre." })
    @Min(0, { message: "La valeur de cooldown de l'objet doit être supérieure ou égale à 0." })
    @IsOptional()
    @Expose()
    cooldown: number = 0;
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
