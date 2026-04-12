import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';

export interface DoorObjectiveCostContext {
    game: Game;
    start: Coordinate;
    objectiveTarget: Coordinate;
    playerId: string;
    allowOccupiedTarget: boolean;
    maxAdditionalDoorOpenings?: number;
}
