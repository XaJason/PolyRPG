import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsEnum, ValidateNested } from 'class-validator';
import { GameMapTemplate } from '@common/interface/game-map.interface';
import { MapSize } from '@common/enum/map-size.enum';
import { Expose, Type } from 'class-transformer';
import { GameType } from '@common/enum/game-type.enum';
import { Tile } from '@common/interface/tile.interface';
import { TileRowDto } from '@app/model/dto/tile/tile.dto';

export class GameMapTemplateDto implements GameMapTemplate {
    @ApiProperty()
    @Expose()
    @IsEnum(MapSize, { message: `La taille de la carte doit être une valeur de ${Object.values(MapSize).join(', ')}.` })
    public mapSize: MapSize;

    @ApiProperty()
    @Expose()
    @IsEnum(GameType, { message: `Le type de jeu doit être une valeur de ${Object.values(GameType).join(', ')}.` })
    public gameType: GameType;

    @ApiProperty()
    @Expose()
    @IsArray({ message: 'Les tuiles doivent être un tableau de tableaux de types de tuiles.' })
    @ValidateNested({ each: true })
    @Type(() => TileRowDto)
    public tiles: Tile[][];
}
