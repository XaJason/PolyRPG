import { MapSize } from '@common/enum/map-size.enum';
import { GameType } from '@common/enum/game-type.enum';
import { GameMapInfo } from '@common/interface/game-map.interface';
import { Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class GameMapInfoDto implements GameMapInfo {
    @ApiProperty()
    @Expose()
    id: string;

    @ApiProperty()
    @Expose()
    name: string;

    @ApiProperty()
    @Expose()
    description: string;

    @ApiProperty()
    @Expose()
    mapSize: MapSize;

    @ApiProperty()
    @Expose()
    gameType: GameType;

    @ApiProperty()
    @Expose()
    visibility: boolean;

    @ApiProperty({ required: false })
    @Expose()
    lastModified?: Date;
}
