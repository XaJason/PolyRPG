import { OBJECT_TILES_INFO } from '@app/constants/game.constants';
import { ObjectTile } from '@app/interfaces/core/tiles.interface';
import { MAP_SIZES_INFOS } from '@common/common.constants';
import { GameType } from '@common/enum/game-type.enum';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { GameMap } from '@common/interface/game-map.interface';
import { OBJECT_ASSETS_MANIFEST } from '@game-assets/manifest/object-assets.manifest';
import { toClientAssetUrl } from '@game-assets/paths/asset-paths';

// eslint-disable-next-line max-lines-per-function -- The function is straightforward and breaking it down would not improve readability.
export function getObjectTilesFromConfig(map: GameMap): ObjectTile[] {
    const mapConfig = MAP_SIZES_INFOS[map.mapSize as MapSize];
    const objects: ObjectTile[] = [];

    objects.push({
        textureUrl: toClientAssetUrl(OBJECT_ASSETS_MANIFEST[MapObjectType.StartPoint].assetRelativePath),
        name: 'Point de départ',
        description: 'Player starting point. Respawn point. CTF objective.',
        maxInstances: mapConfig.maxStartPoints,
        tileSize: OBJECT_TILES_INFO[MapObjectType.StartPoint].tileSize,
        type: MapObjectType.StartPoint,
    });
    objects.push({
        textureUrl: toClientAssetUrl(OBJECT_ASSETS_MANIFEST[MapObjectType.HealthSanctuary].assetRelativePath),
        name: 'Sanctuaire de soin',
        description: "Sanctuary that regenerates the player's health. Takes 2x2 tiles.",
        maxInstances: mapConfig.maxSanctuaries,
        tileSize: OBJECT_TILES_INFO[MapObjectType.HealthSanctuary].tileSize,
        type: MapObjectType.HealthSanctuary,
    });
    objects.push({
        textureUrl: toClientAssetUrl(OBJECT_ASSETS_MANIFEST[MapObjectType.CombatSanctuary].assetRelativePath),
        name: 'Sanctuaire de combat',
        description: "Sanctuary granting a +1 attack and +1 defense bonus until the end of the player's next turn. Takes 2x2 tiles.",
        maxInstances: mapConfig.maxSanctuaries,
        tileSize: OBJECT_TILES_INFO[MapObjectType.CombatSanctuary].tileSize,
        type: MapObjectType.CombatSanctuary,
    });

    if (map.gameType === GameType.Ctf) {
        objects.push({
            textureUrl: toClientAssetUrl(OBJECT_ASSETS_MANIFEST[MapObjectType.Flag].assetRelativePath),
            name: 'Drapeau',
            description: 'Drapeau à capturer. Objectif CTF.',
            maxInstances: 1,
            tileSize: OBJECT_TILES_INFO[MapObjectType.Flag].tileSize,
            type: MapObjectType.Flag,
        });
    }
    return objects;
}
