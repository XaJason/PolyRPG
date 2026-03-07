import { Player } from '../../common/interface/player.interface';
import { MapTerrainType } from '../../common/enum/map-terrain-type.enum';

export interface TileInfo {
    terrainType: MapTerrainType;
    player: Player | null;
}
