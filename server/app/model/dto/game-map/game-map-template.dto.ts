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
    @IsEnum(MapSize)
    mapSize: MapSize;

    @ApiProperty()
    @Expose()
    @IsEnum(GameType)
    gameType: GameType;

    @ApiProperty()
    @Expose()
    @IsArray()
    @IsTileMatrix()
    tiles: TileType[][];
}
