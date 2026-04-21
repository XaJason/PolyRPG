import { TerrainTile } from '@app/interfaces/core/tiles.interface';
import { NotificationData } from '@app/interfaces/notification.interface';
import { ErrorType } from '@common/enum/error-type.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';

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
        textureUrl: 'assets/tiles/grass.png',
        name: 'Grass',
        description: 'Grass tool: Place a grass tile at the specified location.',
        type: MapTerrainType.Ground,
    },
    {
        textureUrl: 'assets/tiles/brick.png',
        name: 'Wall',
        description: 'Blocks movement. Required for placing doors.',
        type: MapTerrainType.Wall,
    },
    {
        textureUrl: 'assets/tiles/ice.png',
        name: 'Ice',
        description: 'Free (0 pts), but -2 attack/defense in combat.',
        type: MapTerrainType.Ice,
    },
    {
        textureUrl: 'assets/tiles/water.png',
        name: 'Water',
        description: 'Costs 2 movement points.',
        type: MapTerrainType.Water,
    },
    {
        textureUrl: 'assets/tiles/closed_door.png',
        name: 'Door',
        description: 'Can be opened and closed. Requires walls on each side.',
        type: MapTerrainType.ClosedDoor,
        alternateType: MapTerrainType.OpenDoor,
        alternateTextureUrl: 'assets/tiles/open_door.png',
    },
];
