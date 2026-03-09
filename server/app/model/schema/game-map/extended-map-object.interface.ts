import { Coordinate } from '@common/interface/coordinate.interface';
import { MapObject } from '@common/interface/tile.interface';

export interface ExtendedMapObject extends MapObject {
    coordinate: Coordinate;
}
