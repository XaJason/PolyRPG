import { TerrainTile } from '@app/interfaces/core/tiles.interface';
import { NotificationData } from '@app/interfaces/notification.interface';
import { ErrorType } from '@common/enum/error-type.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { TERRAIN_ASSETS_MANIFEST } from '@game-assets/manifest/terrain-assets.manifest';
import { toClientAssetUrl } from '@game-assets/paths/asset-paths';

export const EDITOR_TOOL_BUTTON_ICON_SIZE = 48;
export const EDITOR_STORED_MAP_KEY = 'initialMap';

export const EDITOR_ID_QUERY_PARAM = 'id';
export const EDITOR_GAME_TYPE_QUERY_PARAM = 'gameType';
export const EDITOR_MAP_SIZE_QUERY_PARAM = 'mapSize';

export const buildEditorNotification = (message: string): NotificationData => {
    return {
        title: 'EDITOR',
        description: message,
    };
};

export const buildValidationErrorNotification = (message: string, multipleErrors: boolean = false): NotificationData => {
    return {
        title: `VALIDATION ERROR${multipleErrors ? 'S' : ''}`,
        description: message,
        level: 'error',
        durationMs: 10000,
        dismissable: true,
    };
};

export const SAVED_SUCCESSFULLY_MESSAGE = buildEditorNotification('The level has been saved.');
export const INVALID_NAME_DESCRIPTION_MESSAGE = buildValidationErrorNotification("Don't forget to give your game a name and description!");
export const EDITOR_UNKNOWN_SERVER_ERROR_MESSAGE = buildValidationErrorNotification(
    'An unknown error occurred while saving the level. Please try again.',
);
export const IMPOSSIBLE_PLACEMENT_MESSAGE = buildValidationErrorNotification('Placement not possible at this location.');
export const TEXTURE_LOAD_ERROR_MESSAGE = buildValidationErrorNotification('Unable to load editor textures.');

export const EDITOR_ERROR_TYPE_MESSAGES: Record<ErrorType, string> = {
    [ErrorType.NotFound]: 'The level was not found.',
    [ErrorType.Conflict]: 'This level cannot be saved right now because it conflicts with another version.',
    [ErrorType.Internal]: 'The server encountered a problem. Please try again later.',
    [ErrorType.Validation]: 'Some level information is invalid. Check the indicated fields.',
    [ErrorType.Forbidden]: 'You do not have permission to perform this action.',
};

export const EDITOR_TERRAIN_TILES: TerrainTile[] = [
    {
        textureUrl: toClientAssetUrl(TERRAIN_ASSETS_MANIFEST[MapTerrainType.Ground].assetRelativePath),
        name: TERRAIN_ASSETS_MANIFEST[MapTerrainType.Ground].name,
        description: TERRAIN_ASSETS_MANIFEST[MapTerrainType.Ground].editorDescription,
        type: MapTerrainType.Ground,
    },
    {
        textureUrl: toClientAssetUrl(TERRAIN_ASSETS_MANIFEST[MapTerrainType.Wall].assetRelativePath),
        name: TERRAIN_ASSETS_MANIFEST[MapTerrainType.Wall].name,
        description: TERRAIN_ASSETS_MANIFEST[MapTerrainType.Wall].editorDescription,
        type: MapTerrainType.Wall,
    },
    {
        textureUrl: toClientAssetUrl(TERRAIN_ASSETS_MANIFEST[MapTerrainType.Ice].assetRelativePath),
        name: TERRAIN_ASSETS_MANIFEST[MapTerrainType.Ice].name,
        description: TERRAIN_ASSETS_MANIFEST[MapTerrainType.Ice].editorDescription,
        type: MapTerrainType.Ice,
    },
    {
        textureUrl: toClientAssetUrl(TERRAIN_ASSETS_MANIFEST[MapTerrainType.Water].assetRelativePath),
        name: TERRAIN_ASSETS_MANIFEST[MapTerrainType.Water].name,
        description: TERRAIN_ASSETS_MANIFEST[MapTerrainType.Water].editorDescription,
        type: MapTerrainType.Water,
    },
    {
        textureUrl: toClientAssetUrl(TERRAIN_ASSETS_MANIFEST[MapTerrainType.ClosedDoor].assetRelativePath),
        name: 'Door',
        description: TERRAIN_ASSETS_MANIFEST[MapTerrainType.ClosedDoor].editorDescription,
        type: MapTerrainType.ClosedDoor,
        alternateType: MapTerrainType.OpenDoor,
        alternateTextureUrl: toClientAssetUrl(TERRAIN_ASSETS_MANIFEST[MapTerrainType.ClosedDoor].alternateAssetRelativePath as string),
    },
];
