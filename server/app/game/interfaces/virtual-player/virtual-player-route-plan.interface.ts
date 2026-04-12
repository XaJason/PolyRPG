import { Direction } from '@common/enum/direction.enum';
import { Coordinate } from '@common/interface/coordinate.interface';

export interface RoutePlan {
    directions: Direction[];
    doorTarget: Coordinate | null;
}
