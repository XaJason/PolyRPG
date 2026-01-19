import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { ApiProperty } from '@nestjs/swagger';
import { Document, Types } from 'mongoose';
import { MapSize } from '@app/model/enum/map-size.enum';
import { TileTypes } from '@app/model/enum/tile-types.enum';
import { Coordinate } from '@app/model/type/coordinate.type';
import { GameType } from '@app/model/enum/game-type.enum';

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
    @Prop({ required: true })
    visibility: boolean;

    @Prop({ required: false })
    lastModified?: Date;

    @ApiProperty()
    @Prop({ required: false })
    lastModified?: Date;

    @ApiProperty()
    @Prop({ required: true })
    tiles: TileTypes[][];

    @ApiProperty()
    @Prop({ required: true })
    startPoints: Coordinate[];

    @ApiProperty()
    _id?: Types.ObjectId;
}

export const gameMapSchema = SchemaFactory.createForClass(GameMap);
