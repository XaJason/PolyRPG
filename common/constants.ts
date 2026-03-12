import { MapTerrainType } from './enum/map-terrain-type.enum';
import { MapSizesInfos } from './interface/map-sizes-infos.interface';
import { PreviewImageConfig } from './interface/preview-image-config.interface';

export const MAX_GAME_MAP_NAME_LENGTH = 25;
export const MAX_PLAYER_NAME_LENGTH = 25;
export const MIN_PLAYER_NAME_LENGTH = 3;
export const PLAYER_NAME_VALID_PATTERN = /^[A-Za-z0-9_]+$/;
export const MAX_PLAYER_STAT_VALUE = 8;
export const MAX_GAME_MAP_DESCRIPTION_LENGTH = 200;
export const CHAT_MESSAGE_MAX_LENGTH = 250;
export const MAX_PREVIEW_IMAGE_SIZE_BYTES = 500000;
export const SOCKET_ID_HEADER = 'x-socket-id';

export const PLAYER_ACTIONS_PER_TURN = 1;

export const DEFAULT_TILE_TYPE: MapTerrainType = MapTerrainType.Ground;

export const MAX_FLAGS_PER_MAP = 1;

export const MAP_SIZES_INFOS: MapSizesInfos = {
    '10x10': {
        name: 'Petite',
        size: 10,
        minPlayers: 2,
        maxPlayers: 2,
        maxStartPoints: 2,
        maxSanctuaries: 1,
    },
    '15x15': {
        name: 'Moyenne',
        size: 15,
        minPlayers: 2,
        maxPlayers: 4,
        maxStartPoints: 4,
        maxSanctuaries: 2,
    },
    '20x20': {
        name: 'Grande',
        size: 20,
        minPlayers: 2,
        maxPlayers: 6,
        maxStartPoints: 6,
        maxSanctuaries: 4,
    },
};

export const PREVIEW_IMAGE_CONFIG: PreviewImageConfig = {
    resolution: 512,
    type: 'image/jpeg',
    quality: 0.67,
};
