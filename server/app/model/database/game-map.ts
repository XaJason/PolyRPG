import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { TileType } from '@common/enum/tile-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { ApiProperty } from '@nestjs/swagger';
<<<<<<< HEAD
import { Document, Types } from 'mongoose';
import { mongooseLeanVirtuals } from 'mongoose-lean-virtuals';
=======
import { Document } from 'mongoose';
import { MapSize } from '@app/model/enum/map-size.enum';
import { TileTypes } from '@app/model/enum/tile-types.enum';
import { Coordinate } from '@app/model/type/coordinate.type';
import { GameType } from '@app/model/enum/game-type.enum';
>>>>>>> 3edc53d (feat(database): Add gameType to the GameMap and enforce unique name)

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
<<<<<<< HEAD
    @Prop({ required: true, default: false })
    isVisible: boolean;

    @Prop({ required: false })
    lastModified?: Date;
=======
    @Prop({ required: true })
    visibility: boolean;
>>>>>>> 3edc53d (feat(database): Add gameType to the GameMap and enforce unique name)

    @ApiProperty()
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
