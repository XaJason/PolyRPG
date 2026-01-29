import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { ApiProperty } from '@nestjs/swagger';
import { Document, Types } from 'mongoose';
import { mongooseLeanVirtuals } from 'mongoose-lean-virtuals';
import { MapSize } from '@common/enum/map-size.enum';
import { TileType } from '@common/enum/tile-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameType } from '@common/enum/game-type.enum';

export type GameMapDocument = GameMap & Document;

@Schema()
export class GameMap {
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
    tiles: TileType[][];

    @ApiProperty()
    @Prop({ required: true })
    startPoints: Coordinate[];

    @ApiProperty()
    @Prop({ required: false })
    flags?: Coordinate[];

    @ApiProperty()
    @Prop({ required: false })
    healthSanctuaries?: Coordinate[];

    @ApiProperty()
    @Prop({ required: false })
    combatSanctuaries?: Coordinate[];

    @ApiProperty()
    @Prop({ required: false })
    previewImage?: string;

    @ApiProperty()
    _id?: Types.ObjectId;
}

export const gameMapSchema = SchemaFactory.createForClass(GameMap).plugin(mongooseLeanVirtuals);
