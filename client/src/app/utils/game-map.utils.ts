import { MapObjectType } from '@common/enum/map-object-type.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { GameMap } from '@common/interface/game-map.interface';

export namespace GameMapUtils {
    export function containsTerrainType(map: GameMap, terrainType: MapTerrainType) {
        return map.tiles.some((row) => row.some((tile) => tile.terrainType === terrainType));
    }

    export function containsObjectType(map: GameMap, objectType: MapObjectType) {
        return map.tiles.some((row) => row.some((tile) => tile.object?.type === objectType));
    }
}
