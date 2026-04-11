import { Direction } from './enum/direction.enum';
import { MapTerrainType } from './enum/map-terrain-type.enum';
import { Coordinate } from './interface/coordinate.interface';
import { MapSizesInfos } from './interface/map-sizes-infos.interface';
import { PlayerSpecs } from './interface/player.interface';
import { PreviewImageConfig } from './interface/preview-image-config.interface';

export const MAX_GAME_MAP_NAME_LENGTH = 25;
export const MAX_GAME_MAP_DESCRIPTION_LENGTH = 200;

export const MAX_PLAYER_NAME_LENGTH = 25;
export const MIN_PLAYER_NAME_LENGTH = 3;
export const PLAYER_NAME_VALID_PATTERN = /^[A-Za-z0-9_]+$/;
export const MIN_PLAYER_AVATAR_INDEX = 1;
export const MAX_PLAYER_AVATAR_INDEX = 12;

export const MAX_PLAYER_STAT_VALUE = 8;
export const PLAYER_SPEC_BONUS_VALUE = 2;
export type BonusAttribute = keyof Pick<PlayerSpecs, 'health' | 'speed'>;
export const PLAYER_SPEC_BONUS_ATTRIBUTES: readonly BonusAttribute[] = ['health', 'speed'];
export const PLAYER_BASE_SPECS: Omit<PlayerSpecs, 'style'> = {
    health: 6,
    speed: 6,
    attack: 4,
    defense: 4,
};

export const CHAT_MESSAGE_MAX_LENGTH = 200;
export const MAX_PREVIEW_IMAGE_SIZE_BYTES = 500000;
export const SOCKET_ID_HEADER = 'x-socket-id';

export const RANDOMIZING_FACTOR = 0.5;

export const MILLISECONDS_PER_SECOND = 1000;

export const DEFAULT_TILE_TYPE: MapTerrainType = MapTerrainType.Ground;

export const BIG_DIE = 6;
export const SMALL_DIE = 4;

export const POSTURE_SELECTION_TIMEOUT_DELAY = 10;
export const TURN_DURATION_SECONDS = 30;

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

export const ACTIONABLE_DIRECTIONS: readonly Direction[] = [Direction.Up, Direction.Right, Direction.Down, Direction.Left];

export const MOVEMENTS: Record<Direction, Coordinate> = {
    [Direction.Up]: { x: -1, y: 0 },
    [Direction.Down]: { x: +1, y: 0 },
    [Direction.Left]: { x: 0, y: -1 },
    [Direction.Right]: { x: 0, y: +1 },
};

export const TILE_MOVEMENT_COST: Record<MapTerrainType, number> = {
    [MapTerrainType.Ground]: 1,
    [MapTerrainType.Ice]: 0,
    [MapTerrainType.Water]: 2,
    [MapTerrainType.Wall]: -1,
    [MapTerrainType.OpenDoor]: 1,
    [MapTerrainType.ClosedDoor]: -1,
};
