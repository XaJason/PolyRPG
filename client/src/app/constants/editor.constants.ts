import { ObjectTile, TerrainTile } from '@app/interfaces/core/tiles.interface';
import { ErrorType } from '@common/enum/error-type.enum';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';

export const EDITOR_TOOL_BUTTON_ICON_SIZE = 48;
export const EDITOR_STORED_MAP_KEY = 'initialMap';

export const EDITOR_ID_QUERY_PARAM = 'id';
export const EDITOR_GAME_TYPE_QUERY_PARAM = 'gameType';
export const EDITOR_MAP_SIZE_QUERY_PARAM = 'mapSize';

export const SAVED_SUCCESSFULLY_MESSAGE = 'Le niveau a été enregistré.';
export const INVALID_NAME_DESCRIPTION_MESSAGE = "N'oubliez pas de donner un nom et une description à votre jeu!";
export const EDITOR_UNKNOWN_SERVER_ERROR_MESSAGE = 'Erreur du serveur inconnue!';
export const IMPOSSIBLE_PLACEMENT_MESSAGE = 'Placement impossible à cet endroit.';
export const TEXTURE_LOAD_ERROR_MESSAGE = "Impossible de charger les textures de l'éditeur.";

export const EDITOR_ERROR_TYPE_MESSAGES: Record<ErrorType, string> = {
    [ErrorType.NotFound]: 'Niveau non trouvé',
    [ErrorType.Conflict]: 'Erreur de conflit',
    [ErrorType.Internal]: 'Erreur serveur',
    [ErrorType.Validation]: 'Erreurs de validation',
    [ErrorType.Forbidden]: 'Accès interdit',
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
];

export const EDITOR_START_POINT_TILE_FACTORY = (maxStartPoints: number): ObjectTile => ({
    textureUrl: 'assets/tiles/start.png',
    name: 'Point de départ',
    description: 'Point de départ du joueur. Point de réapparition. Objectif CTF.',
    maxInstances: maxStartPoints,
    tileSize: 1,
    type: MapObjectType.StartPoint,
});
