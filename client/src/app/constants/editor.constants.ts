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
        title: 'ÉDITEUR',
        description: message,
    };
};

export const buildValidationErrorNotification = (message: string, multipleErrors: boolean = false): NotificationData => {
    return {
        title: `ERREUR${multipleErrors ? 'S' : ''} DE VALIDATION`,
        description: message,
        level: 'error',
        durationMs: 10000,
        dismissable: true,
    };
};

export const SAVED_SUCCESSFULLY_MESSAGE = buildEditorNotification('Le niveau a été enregistré.');
export const INVALID_NAME_DESCRIPTION_MESSAGE = buildValidationErrorNotification("N'oubliez pas de donner un nom et une description à votre jeu!");
export const EDITOR_UNKNOWN_SERVER_ERROR_MESSAGE = buildValidationErrorNotification(
    'Une erreur inconnue est survenue lors de la sauvegarde du niveau. Veuillez réessayer.',
);
export const IMPOSSIBLE_PLACEMENT_MESSAGE = buildValidationErrorNotification('Placement impossible à cet endroit.');
export const TEXTURE_LOAD_ERROR_MESSAGE = buildValidationErrorNotification("Impossible de charger les textures de l'éditeur.");

export const EDITOR_ERROR_TYPE_MESSAGES: Record<ErrorType, string> = {
    [ErrorType.NotFound]: 'Le niveau est introuvable.',
    [ErrorType.Conflict]: 'Ce niveau ne peut pas être enregistré pour le moment, car il est en conflit avec une autre version.',
    [ErrorType.Internal]: 'Le serveur a rencontré un problème. Veuillez réessayer plus tard.',
    [ErrorType.Validation]: 'Certaines informations du niveau sont invalides. Vérifiez les champs indiqués.',
    [ErrorType.Forbidden]: "Vous n'avez pas la permission d'effectuer cette action.",
};

export const EDITOR_TERRAIN_TILES: TerrainTile[] = [
    {
        textureUrl: 'assets/tiles/grass.png',
        name: 'Gazon',
        description: "Outil Gazon: Placer une tuile gazon à l'endroit spécifié.",
        type: MapTerrainType.Ground,
    },
    {
        textureUrl: 'assets/tiles/brick.png',
        name: 'Mur',
        description: 'Bloque les déplacements. Requis pour placer des portes.',
        type: MapTerrainType.Wall,
    },
    {
        textureUrl: 'assets/tiles/ice.png',
        name: 'Glace',
        description: 'Gratuit (0 pt), mais -2 pts attaque/défense en combat.',
        type: MapTerrainType.Ice,
    },
    {
        textureUrl: 'assets/tiles/water.png',
        name: 'Eau',
        description: 'Coute 2 pts de mouvement.',
        type: MapTerrainType.Water,
    },
    {
        textureUrl: 'assets/tiles/closed_door.png',
        name: 'Porte',
        description: 'Peut être ouverte et fermée. Nécessite des murs de chaque côté.',
        type: MapTerrainType.ClosedDoor,
        alternateType: MapTerrainType.OpenDoor,
        alternateTextureUrl: 'assets/tiles/open_door.png',
    },
];
