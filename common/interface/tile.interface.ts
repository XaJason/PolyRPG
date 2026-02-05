import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { MapObjectType } from '@common/enum/map-object-type.enums';
import { Coordinate } from './coordinate.interface';

export interface Tile {
    terrainType: MapTerrainType;
    object?: MapObject;
}

export interface MapObject {
    type: MapObjectType;
    origin?: Coordinate;
}
