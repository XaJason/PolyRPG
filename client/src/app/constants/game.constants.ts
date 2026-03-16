import { ObjectTileInfo } from '@app/interfaces/game/object-tile-info.interface';
import { TerrainTileInfo } from '@app/interfaces/game/terrain-tile-info.interface';
import { TILE_MOVEMENT_COST } from '@common/constants';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';

export const AVATAR_ICON_SIZE = 96;
export const DEBUG_MODE_TOGGLE_KEY = 'm';
export const GAME_OVER_REDIRECT_DELAY_MS = 2000;
export const PRE_TURN_DELAY_SECONDS = 3;
export const PRE_TURN_NOTIFICATION_DURATION_MS = 3000;

export const TERRAIN_TILES_INFO: Record<MapTerrainType, TerrainTileInfo> = {
    [MapTerrainType.Ground]: {
        textureUrl: 'assets/tiles/grass.png',
        name: 'Gazon',
        cost: TILE_MOVEMENT_COST[MapTerrainType.Ground],
        effect: 'Aucun effet.',
    },
    [MapTerrainType.Ice]: {
        textureUrl: 'assets/tiles/ice.png',
        name: 'Glace',
        cost: TILE_MOVEMENT_COST[MapTerrainType.Ice],
        effect: 'Mouvement facile.',
    },
    [MapTerrainType.Water]: {
        textureUrl: 'assets/tiles/water.png',
        name: 'Eau',
        cost: TILE_MOVEMENT_COST[MapTerrainType.Water],
        effect: 'Mouvement difficile.',
    },
    [MapTerrainType.Wall]: {
        textureUrl: 'assets/tiles/brick.png',
        name: 'Mur',
        cost: TILE_MOVEMENT_COST[MapTerrainType.Wall],
        effect: 'Infranchissable.',
    },
};

export const OBJECT_TILES_INFO: Record<MapObjectType, ObjectTileInfo> = {
    [MapObjectType.StartPoint]: {
        textureUrl: 'assets/tiles/start.png',
        name: 'Point de départ',
        effect: 'Point de départ du joueur. Point de réapparition. Objectif CTF.',
    },
};
