import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { MapTileObjectType } from '@common/enum/map-object-type.enums';
import { Coordinate } from './coordinate.interface';

export interface Tile {
    terrainType: MapTerrainType;
    object?: MapTileObject;
}

export interface MapTileObject {
    type: MapTileObjectType;
    origin?: Coordinate;
}
