import { ObjectTileInfo } from '@app/interfaces/game/object-tile-info.interface';
import { TerrainTileInfo } from '@app/interfaces/game/terrain-tile-info.interface';
import { NotificationData } from '@app/interfaces/notification.interface';
import { TILE_MOVEMENT_COST } from '@common/common.constants';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { OBJECT_ASSETS_MANIFEST } from '@game-assets/manifest/object-assets.manifest';
import { TERRAIN_ASSETS_MANIFEST } from '@game-assets/manifest/terrain-assets.manifest';
import { toClientAssetUrl } from '@game-assets/paths/asset-paths';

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
        textureUrl: toClientAssetUrl(TERRAIN_ASSETS_MANIFEST[MapTerrainType.Ground].assetRelativePath),
        name: TERRAIN_ASSETS_MANIFEST[MapTerrainType.Ground].name,
        cost: TILE_MOVEMENT_COST[MapTerrainType.Ground],
        effect: TERRAIN_ASSETS_MANIFEST[MapTerrainType.Ground].effect,
    },
    [MapTerrainType.Ice]: {
        textureUrl: toClientAssetUrl(TERRAIN_ASSETS_MANIFEST[MapTerrainType.Ice].assetRelativePath),
        name: TERRAIN_ASSETS_MANIFEST[MapTerrainType.Ice].name,
        cost: TILE_MOVEMENT_COST[MapTerrainType.Ice],
        effect: TERRAIN_ASSETS_MANIFEST[MapTerrainType.Ice].effect,
    },
    [MapTerrainType.Water]: {
        textureUrl: toClientAssetUrl(TERRAIN_ASSETS_MANIFEST[MapTerrainType.Water].assetRelativePath),
        name: TERRAIN_ASSETS_MANIFEST[MapTerrainType.Water].name,
        cost: TILE_MOVEMENT_COST[MapTerrainType.Water],
        effect: TERRAIN_ASSETS_MANIFEST[MapTerrainType.Water].effect,
    },
    [MapTerrainType.Wall]: {
        textureUrl: toClientAssetUrl(TERRAIN_ASSETS_MANIFEST[MapTerrainType.Wall].assetRelativePath),
        name: TERRAIN_ASSETS_MANIFEST[MapTerrainType.Wall].name,
        cost: TILE_MOVEMENT_COST[MapTerrainType.Wall],
        effect: TERRAIN_ASSETS_MANIFEST[MapTerrainType.Wall].effect,
    },
    [MapTerrainType.ClosedDoor]: {
        textureUrl: toClientAssetUrl(TERRAIN_ASSETS_MANIFEST[MapTerrainType.ClosedDoor].assetRelativePath),
        name: TERRAIN_ASSETS_MANIFEST[MapTerrainType.ClosedDoor].name,
        cost: TILE_MOVEMENT_COST[MapTerrainType.ClosedDoor],
        effect: TERRAIN_ASSETS_MANIFEST[MapTerrainType.ClosedDoor].effect,
    },
    [MapTerrainType.OpenDoor]: {
        textureUrl: toClientAssetUrl(TERRAIN_ASSETS_MANIFEST[MapTerrainType.OpenDoor].assetRelativePath),
        name: TERRAIN_ASSETS_MANIFEST[MapTerrainType.OpenDoor].name,
        cost: TILE_MOVEMENT_COST[MapTerrainType.OpenDoor],
        effect: TERRAIN_ASSETS_MANIFEST[MapTerrainType.OpenDoor].effect,
    },
};

export const OBJECT_TILES_INFO: Record<MapObjectType, ObjectTileInfo> = {
    [MapObjectType.StartPoint]: {
        textureUrl: toClientAssetUrl(OBJECT_ASSETS_MANIFEST[MapObjectType.StartPoint].assetRelativePath),
        name: OBJECT_ASSETS_MANIFEST[MapObjectType.StartPoint].name,
        effect: OBJECT_ASSETS_MANIFEST[MapObjectType.StartPoint].effect,
        tileSize: OBJECT_ASSETS_MANIFEST[MapObjectType.StartPoint].tileSize,
    },
    [MapObjectType.HealthSanctuary]: {
        textureUrl: toClientAssetUrl(OBJECT_ASSETS_MANIFEST[MapObjectType.HealthSanctuary].assetRelativePath),
        name: OBJECT_ASSETS_MANIFEST[MapObjectType.HealthSanctuary].name,
        effect: OBJECT_ASSETS_MANIFEST[MapObjectType.HealthSanctuary].effect,
        tileSize: OBJECT_ASSETS_MANIFEST[MapObjectType.HealthSanctuary].tileSize,
        tiledTextureUrls: OBJECT_ASSETS_MANIFEST[MapObjectType.HealthSanctuary].tiledAssetRelativePaths?.map((row) =>
            row.map((assetRelativePath) => toClientAssetUrl(assetRelativePath)),
        ),
    },
    [MapObjectType.CombatSanctuary]: {
        textureUrl: toClientAssetUrl(OBJECT_ASSETS_MANIFEST[MapObjectType.CombatSanctuary].assetRelativePath),
        name: OBJECT_ASSETS_MANIFEST[MapObjectType.CombatSanctuary].name,
        effect: OBJECT_ASSETS_MANIFEST[MapObjectType.CombatSanctuary].effect,
        tileSize: OBJECT_ASSETS_MANIFEST[MapObjectType.CombatSanctuary].tileSize,
        tiledTextureUrls: OBJECT_ASSETS_MANIFEST[MapObjectType.CombatSanctuary].tiledAssetRelativePaths?.map((row) =>
            row.map((assetRelativePath) => toClientAssetUrl(assetRelativePath)),
        ),
    },
    [MapObjectType.Flag]: {
        textureUrl: toClientAssetUrl(OBJECT_ASSETS_MANIFEST[MapObjectType.Flag].assetRelativePath),
        name: OBJECT_ASSETS_MANIFEST[MapObjectType.Flag].name,
        effect: OBJECT_ASSETS_MANIFEST[MapObjectType.Flag].effect,
        tileSize: OBJECT_ASSETS_MANIFEST[MapObjectType.Flag].tileSize,
    },
};
