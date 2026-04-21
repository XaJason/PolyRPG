import { GameMap } from '@common/interface/game-map.interface';

export interface FullGameMap extends Omit<GameMap, 'previewUrl'> {}
