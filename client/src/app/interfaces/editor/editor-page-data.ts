import { GameMap } from '@common/interface/game-map.interface';
import { Settings } from '@common/interface/settings.interface';

export interface EditorPageData {
    gameMap: GameMap;
    settings: Settings;
}
