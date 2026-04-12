import { VirtualAction } from '@app/game/interfaces/virtual-player-action.interface';
import { Coordinate } from '@common/interface/coordinate.interface';
import { VirtualObjective } from './virtual-player-objective.interface';

export interface VirtualTurnPlan {
    objective: VirtualObjective;
    commands: VirtualAction[];
    nextCommandIndex: number;
    expectedPosition: Coordinate | null;
}
