import { TileType } from "./enum/tile-type.enum";
import { MapSizesInfos } from "./interface/map-sizes-infos.interface";

export const NAME_MAX_LENGTH = 25;
export const DESCRIPTION_MAX_LENGTH = 200;

export const DEFAULT_TILE_TYPE: TileType = TileType.GROUND;
export const MAX_PREVIEW_IMAGE_SIZE_BYTES = 500000; // 500 KB

export const MAX_FLAGS_PER_MAP = 1;

export const MAP_SIZES_INFOS: MapSizesInfos = {
    "10x10": {
      "name": "Small",
      "size": 10,
      "maxStartPoints": 2,
      "maxSanctuaries": 1
    },
    "15x15": {
      "name": "Medium",
      "size": 15,
      "maxStartPoints": 4,
      "maxSanctuaries":2
    },
    "20x20": {
      "name": "Large",
      "size": 20,
      "maxStartPoints": 6,
      "maxSanctuaries": 4
    }
}
