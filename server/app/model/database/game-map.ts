import { FullGameMap } from '@app/model/schema/full-game-map.interface';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { Tile } from '@common/interface/tile.interface';
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { ApiProperty } from '@nestjs/swagger';
import { Document, Types } from 'mongoose';
import { mongooseLeanVirtuals } from 'mongoose-lean-virtuals';

export type GameMapDocument = GameMap & Document;

@Schema()
export class GameMap implements FullGameMap {
    @ApiProperty()
    public readonly id: string;

    @ApiProperty()
    @Prop({ required: true, unique: true })
    public name: string;

    @ApiProperty()
    @Prop({ required: true })
    public description: string;

    @ApiProperty()
    @Prop({ required: true, enum: MapSize })
    public mapSize: MapSize;

    @ApiProperty()
    @Prop({ required: true, enum: GameType })
    public gameType: GameType;

    @ApiProperty()
    @Prop({ required: true, default: false })
    public isVisible: boolean;

    @Prop({ required: false })
    public lastModified?: Date;

    @ApiProperty()
    @Prop({ required: true })
    public tiles: Tile[][];

    @ApiProperty()
    @Prop({ required: false, default: '' })
    public previewImage: string;

    @ApiProperty()
    public _id?: Types.ObjectId;
}

export const gameMapSchema = SchemaFactory.createForClass(GameMap).plugin(mongooseLeanVirtuals);
