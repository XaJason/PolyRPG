import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';

export interface GameSelection {
    type: GameType;
    size: MapSize;
}
