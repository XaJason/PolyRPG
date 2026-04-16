import { Direction } from '@common/enum/direction.enum';
import { Coordinate } from '@common/interface/coordinate.interface';

export interface WeightedPathOptions {
    excludePlayerId?: string;
    allowOccupiedTarget?: boolean;
    openedDoorCoordinate?: Coordinate;
}

export interface WeightedPathResult {
    totalCost: number;
    firstDirection: Direction | null;
    directions: Direction[];
}
