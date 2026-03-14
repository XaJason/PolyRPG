import { ObjectTile } from '@app/interfaces/core/tiles.interface';
import { MapObjectType } from '@common/enum/map-object-type.enum';

export const TURN_STARTING_POPUP_MESSAGE = "C'est bientôt au tour de %s!";

export const GAME_OBJECT_TILES: ObjectTile[] = [
    {
        textureUrl: 'assets/tiles/start.png',
        name: 'Point de départ',
        description: 'Point de départ du joueur. Point de réapparition. Objectif CTF.',
        maxInstances: 1,
        tileSize: 1,
        type: MapObjectType.StartPoint,
    },
];
