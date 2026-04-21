import { ObjectTileInfo } from '@app/interfaces/game/object-tile-info.interface';
import { TerrainTileInfo } from '@app/interfaces/game/terrain-tile-info.interface';
import { NotificationData } from '@app/interfaces/notification.interface';
import { TILE_MOVEMENT_COST } from '@common/common.constants';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';

export const AVATAR_ICON_SIZE = 96;
export const DEBUG_MODE_TOGGLE_KEY = 'm';
export const GAME_OVER_REDIRECT_DELAY_MS = 5000;
export const PRE_TURN_DELAY_SECONDS = 3;
export const PRE_TURN_NOTIFICATION_DURATION_MS = 3000;

export const PLAYER_TURN_WAITING_TEXT = 'Waiting for players...';
export const PLAYER_TURN_PRE_TURN_NOTIFICATION = (playerName: string, countdown: number): NotificationData => ({
    title: 'NEXT TURN',
    description: PLAYER_TURN_PRE_TURN_TEXT(playerName, countdown),
    level: 'info',
    dismissable: true,
    durationMs: PRE_TURN_NOTIFICATION_DURATION_MS,
});

export const buildActionResultMessage = (message: string): NotificationData => ({
    title: 'ACTION RESULT',
    description: message,
    level: 'info',
    dismissable: true,
});

export const PLAYER_TURN_PRE_TURN_TEXT = (playerName: string, countdown: number) =>
    `${playerName}'s turn starts in ${countdown} second${countdown === 1 ? '' : 's'}.`;
export const PLAYER_TURN_ACTIVE_TEXT = (playerName: string) => `It's ${playerName}'s turn!`;
export const PLAYER_TURN_SELF_TEXT = "It's your turn!";

export const TERRAIN_TILES_INFO: Record<MapTerrainType, TerrainTileInfo> = {
    [MapTerrainType.Ground]: {
        textureUrl: 'assets/tiles/grass.png',
        name: 'Grass',
        cost: TILE_MOVEMENT_COST[MapTerrainType.Ground],
        effect: 'No effect.',
    },
    [MapTerrainType.Ice]: {
        textureUrl: 'assets/tiles/ice.png',
        name: 'Ice',
        cost: TILE_MOVEMENT_COST[MapTerrainType.Ice],
        effect: 'Easy movement.',
    },
    [MapTerrainType.Water]: {
        textureUrl: 'assets/tiles/water.png',
        name: 'Water',
        cost: TILE_MOVEMENT_COST[MapTerrainType.Water],
        effect: 'Difficult movement.',
    },
    [MapTerrainType.Wall]: {
        textureUrl: 'assets/tiles/brick.png',
        name: 'Wall',
        cost: TILE_MOVEMENT_COST[MapTerrainType.Wall],
        effect: 'Impassable.',
    },
    [MapTerrainType.ClosedDoor]: {
        textureUrl: 'assets/tiles/closed_door.png',
        name: 'Closed door',
        cost: TILE_MOVEMENT_COST[MapTerrainType.ClosedDoor],
        effect: 'Can be opened.',
    },
    [MapTerrainType.OpenDoor]: {
        textureUrl: 'assets/tiles/open_door.png',
        name: 'Open door',
        cost: TILE_MOVEMENT_COST[MapTerrainType.OpenDoor],
        effect: 'Can be closed.',
    },
};

export const OBJECT_TILES_INFO: Record<MapObjectType, ObjectTileInfo> = {
    [MapObjectType.StartPoint]: {
        textureUrl: 'assets/tiles/start.png',
        name: 'Start point',
        effect: 'Player start point. Respawn point. CTF objective.',
        tileSize: 1,
    },
    [MapObjectType.HealthSanctuary]: {
        textureUrl: 'assets/tiles/health_sanctuary.png',
        name: 'Health sanctuary',
        effect: "Sanctuary that regenerates the player's health.",
        tileSize: 2,
        tiledTextureUrls: [
            ['assets/tiles/health_sanctuary_tl.png', 'assets/tiles/health_sanctuary_tr.png'],
            ['assets/tiles/health_sanctuary_bl.png', 'assets/tiles/health_sanctuary_br.png'],
        ],
    },
    [MapObjectType.CombatSanctuary]: {
        textureUrl: 'assets/tiles/combat_sanctuary.png',
        name: 'Combat sanctuary',
        effect: "Sanctuary granting +1 attack and +1 defense bonus until the end of the player's next turn.",
        tileSize: 2,
        tiledTextureUrls: [
            ['assets/tiles/combat_sanctuary_tl.png', 'assets/tiles/combat_sanctuary_tr.png'],
            ['assets/tiles/combat_sanctuary_bl.png', 'assets/tiles/combat_sanctuary_br.png'],
        ],
    },
    [MapObjectType.Flag]: {
        textureUrl: 'assets/tiles/flag.png',
        name: 'Flag',
        effect: 'Flag to capture. CTF objective.',
        tileSize: 1,
    },
};
