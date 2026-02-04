import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsEnum } from 'class-validator';
import { GameMapTemplate } from '@common/interface/game-map.interface';
import { IsTileMatrix } from '@app/model/validator/is-tile-matrix.validator';
import { MapSize } from '@common/enum/map-size.enum';
import { TileType } from '@common/enum/tile-type.enum';
import { Expose } from 'class-transformer';
import { GameType } from '@common/enum/game-type.enum';

export class GameMapTemplateDto implements GameMapTemplate {
    @ApiProperty()
    @Expose()
    @IsEnum(MapSize, { message: `La taille de la carte doit être une valeur de ${Object.values(MapSize).join(', ')}.` })
    mapSize: MapSize;

    @ApiProperty()
    @Expose()
    @IsEnum(GameType, { message: `Le type de jeu doit être une valeur de ${Object.values(GameType).join(', ')}.` })
    gameType: GameType;

    @ApiProperty()
    @Expose()
    @IsArray({ message: 'Les tuiles doivent être un tableau de tableaux de types de tuiles.' })
    @IsTileMatrix({ message: 'La matrice de tuiles est invalide.' })
    tiles: TileType[][];
}
