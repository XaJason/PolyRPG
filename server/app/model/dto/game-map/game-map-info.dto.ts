import { MapSize } from '@common/enum/map-size.enum';
import { GameType } from '@common/enum/game-type.enum';
import { GameMapInfo } from '@common/interface/game-map.interface';
import { Expose } from 'class-transformer';

export class GameMapInfoDto implements GameMapInfo {
    @Expose()
    id: string;

    @Expose()
    name: string;

    @Expose()
    description: string;

    @Expose()
    mapSize: MapSize;

    @Expose()
    gameType: GameType;

    @Expose()
    visibility: boolean;

    @Expose()
    lastModified?: Date;
}
