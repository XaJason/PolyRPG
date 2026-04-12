import { VirtualObjectiveMode } from '@app/enum/virtual-objective-mode.enum';
import { Coordinate } from '@common/interface/coordinate.interface';

export interface VirtualObjective {
    mode: VirtualObjectiveMode;
    target: Coordinate | null;
    shouldHoldPosition: boolean;
}
