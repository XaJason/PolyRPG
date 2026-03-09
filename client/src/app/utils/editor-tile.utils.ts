import { ObjectTile } from '@app/interfaces/core/tiles.interface';
import { MapObjectType } from '@common/enum/map-object-type.enum';

export function createEditorStartPointTile(maxStartPoints: number): ObjectTile {
    return {
        textureUrl: 'assets/tiles/start.png',
        name: 'Point de départ',
        description: 'Point de départ du joueur. Point de réapparition. Objectif CTF.',
        maxInstances: maxStartPoints,
        tileSize: 1,
        type: MapObjectType.StartPoint,
    };
}
