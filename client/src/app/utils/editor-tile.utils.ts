import { OBJECT_TILES_INFO } from '@app/constants/game.constants';
import { ObjectTile } from '@app/interfaces/core/tiles.interface';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { GameMap } from '@common/interface/game-map.interface';
import { MAP_SIZES_INFOS } from '@common/common.constants';
import { MapSize } from '@common/enum/map-size.enum';
import { GameType } from '@common/enum/game-type.enum';

// eslint-disable-next-line max-lines-per-function -- The function is straightforward and breaking it down would not improve readability.
export function getObjectTilesFromConfig(map: GameMap): ObjectTile[] {
    const mapConfig = MAP_SIZES_INFOS[map.mapSize as MapSize];
    const objects: ObjectTile[] = [];

    objects.push({
        textureUrl: 'assets/tiles/start.png',
        name: 'Point de départ',
        description: 'Point de départ du joueur. Point de réapparition. Objectif CTF.',
        maxInstances: mapConfig.maxStartPoints,
        tileSize: OBJECT_TILES_INFO[MapObjectType.StartPoint].tileSize,
        type: MapObjectType.StartPoint,
    });
    objects.push({
        textureUrl: 'assets/tiles/health_sanctuary.png',
        name: 'Sanctuaire de soin',
        description: 'Sanctuaire permettant de régénérer la vie du joueur. Occupe 2x2 tuiles.',
        maxInstances: mapConfig.maxSanctuaries,
        tileSize: OBJECT_TILES_INFO[MapObjectType.HealthSanctuary].tileSize,
        type: MapObjectType.HealthSanctuary,
    });
    objects.push({
        textureUrl: 'assets/tiles/combat_sanctuary.png',
        name: 'Sanctuaire de combat',
        description: "Sanctuaire donnant un bonus de +1 d'attaque et +1 de défense jusqu'à la fin du prochain tour du joueur. Occupe 2x2 tuiles.",
        maxInstances: mapConfig.maxSanctuaries,
        tileSize: OBJECT_TILES_INFO[MapObjectType.CombatSanctuary].tileSize,
        type: MapObjectType.CombatSanctuary,
    });

    if (map.gameType === GameType.Ctf) {
        objects.push({
            textureUrl: 'assets/tiles/flag.png',
            name: 'Drapeau',
            description: 'Drapeau à capturer. Objectif CTF.',
            maxInstances: 1,
            tileSize: OBJECT_TILES_INFO[MapObjectType.Flag].tileSize,
            type: MapObjectType.Flag,
        });
    }
    return objects;
}
