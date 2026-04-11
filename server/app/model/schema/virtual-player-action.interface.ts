import { VirtualActionType } from '@app/enum/virtual-action-type.enum';
import { Direction } from '@common/enum/direction.enum';
import { SanctuaryInteractionMode } from '@common/enum/sanctuary-interaction-mode.enum';

export type VirtualAction =
    | { type: VirtualActionType.Move; direction: Direction }
    | { type: VirtualActionType.Attack; direction: Direction }
    | { type: VirtualActionType.Door; direction: Direction }
    | { type: VirtualActionType.Sanctuary; direction: Direction; mode: SanctuaryInteractionMode }
    | { type: VirtualActionType.EndTurn };
