import { Coordinate } from '@common/interface/coordinate.interface';

export interface WeightedPathCostOptions {
    allowOccupiedTarget?: boolean;
    openedDoorCoordinate?: Coordinate;
}
