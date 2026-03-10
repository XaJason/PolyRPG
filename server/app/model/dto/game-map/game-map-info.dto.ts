import { MapSize } from '@common/enum/map-size.enum';
import { GameType } from '@common/enum/game-type.enum';
import { GameMapInfo } from '@common/interface/game-map.interface';
import { Expose } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class GameMapInfoDto implements GameMapInfo {
    @ApiProperty()
    @Expose()
    public id: string;

    @ApiProperty()
    @Expose()
    public name: string;

    @ApiProperty()
    @Expose()
    public description: string;

    @ApiProperty()
    @Expose()
    public mapSize: MapSize;

    @ApiProperty()
    @Expose()
    public gameType: GameType;

    @ApiProperty()
    @Expose()
    public isVisible: boolean;

    @ApiProperty({ required: false })
    @Expose()
    public lastModified?: Date;
}
