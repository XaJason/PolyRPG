import { Direction } from '@common/enum/direction.enum';
import { SanctuaryInteractionMode } from '@common/enum/sanctuary-interaction-mode.enum';

export type VirtualAction =
    | { type: 'move'; direction: Direction }
    | { type: 'attack'; direction: Direction }
    | { type: 'door'; direction: Direction }
    | { type: 'sanctuary'; direction: Direction; mode: SanctuaryInteractionMode }
    | { type: 'end-turn' };
