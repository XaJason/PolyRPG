import { MapObjectType } from '@common/enum/map-object-type.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { Coordinate } from './coordinate.interface';

export interface Tile {
    terrainType: MapTerrainType;
    object?: MapObject;
}

export interface MapObject {
    type: MapObjectType;
    origin?: Coordinate;
    cooldown: number;
}
