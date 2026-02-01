import { TileType } from "./enum/tile-type.enum";
import { MapSizesInfos } from "./interface/map-sizes-infos.interface";

export const DEFAULT_DEFENSE = 4;
export const MAX_VALUE = 8;
export const RANDOM_MULTIPLICATOR = 1000;
export const MAX_USERNAME_LENGTH = 25;
export const MIN_USERNAME_LENGTH = 3;
export const MAX_RANDOM_NAME_NUMBER = 10000;

export const NAME_MAX_LENGTH = 25;
export const DESCRIPTION_MAX_LENGTH = 200;

export const DEFAULT_TILE_TYPE: TileType = TileType.GROUND;
export const MAX_PREVIEW_IMAGE_SIZE_BYTES = 500000; // 500 KB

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
