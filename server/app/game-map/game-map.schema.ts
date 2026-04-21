import { FullGameMap } from '@app/game-map/interfaces/full-game-map.interface';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { PreviewFormat } from '@common/enum/preview-format.enum';
import { Tile } from '@common/interface/tile.interface';
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { ApiProperty } from '@nestjs/swagger';
import { Document, Types } from 'mongoose';
import { mongooseLeanVirtuals } from 'mongoose-lean-virtuals';

export type GameMapDocument = GameMap & Document;

@Schema()
export class GameMap implements FullGameMap {
    @ApiProperty()
    readonly id: string;

    @ApiProperty()
    @Prop({ required: true, unique: true })
    name: string;

    @ApiProperty()
    @Prop({ required: true })
    description: string;

    @ApiProperty()
    @Prop({ required: true, enum: MapSize })
    mapSize: MapSize;

    @ApiProperty()
    @Prop({ required: true, enum: GameType })
    gameType: GameType;

    @ApiProperty()
    @Prop({ required: true, default: false })
    isVisible: boolean;

    @Prop({ required: false })
    lastModified?: Date;

    @ApiProperty()
    @Prop({ required: true })
    tiles: Tile[][];

    @ApiProperty({ enum: PreviewFormat })
    @Prop({ required: true, enum: PreviewFormat, default: PreviewFormat.Webp })
    previewFormat: PreviewFormat;

    @ApiProperty()
    @Prop({ required: true, default: '' })
    previewVersion: string;

    @ApiProperty({ required: false })
    @Prop({ required: false })
    previewUpdatedAt?: Date;

    @ApiProperty()
    _id?: Types.ObjectId;
}

export const gameMapSchema = SchemaFactory.createForClass(GameMap).plugin(mongooseLeanVirtuals);
