import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { toAssetRelativePath } from '../paths/asset-paths';

export interface TerrainAssetManifestEntry {
    terrainType: MapTerrainType;
    assetRelativePath: string;
    name: string;
    effect: string;
    editorDescription: string;
    alternateTerrainType?: MapTerrainType;
    alternateAssetRelativePath?: string;
}

export const TERRAIN_ASSETS_MANIFEST: Record<MapTerrainType, TerrainAssetManifestEntry> = {
    [MapTerrainType.Ground]: {
        terrainType: MapTerrainType.Ground,
        assetRelativePath: toAssetRelativePath('grass.png'),
        name: 'Grass',
        effect: 'No effect.',
        editorDescription: 'Grass tool: Place a grass tile at the specified location.',
    },
    [MapTerrainType.Wall]: {
        terrainType: MapTerrainType.Wall,
        assetRelativePath: toAssetRelativePath('brick.png'),
        name: 'Wall',
        effect: 'Impassable.',
        editorDescription: 'Blocks movement. Required for placing doors.',
    },
    [MapTerrainType.Ice]: {
        terrainType: MapTerrainType.Ice,
        assetRelativePath: toAssetRelativePath('ice.png'),
        name: 'Ice',
        effect: 'Easy movement.',
        editorDescription: 'Free (0 pts), but -2 attack/defense in combat.',
    },
    [MapTerrainType.Water]: {
        terrainType: MapTerrainType.Water,
        assetRelativePath: toAssetRelativePath('water.png'),
        name: 'Water',
        effect: 'Difficult movement.',
        editorDescription: 'Costs 2 movement points.',
    },
    [MapTerrainType.ClosedDoor]: {
        terrainType: MapTerrainType.ClosedDoor,
        assetRelativePath: toAssetRelativePath('closed_door.png'),
        name: 'Closed door',
        effect: 'Can be opened.',
        editorDescription: 'Can be opened and closed. Requires walls on each side.',
        alternateTerrainType: MapTerrainType.OpenDoor,
        alternateAssetRelativePath: toAssetRelativePath('open_door.png'),
    },
    [MapTerrainType.OpenDoor]: {
        terrainType: MapTerrainType.OpenDoor,
        assetRelativePath: toAssetRelativePath('open_door.png'),
        name: 'Open door',
        effect: 'Can be closed.',
        editorDescription: 'Can be opened and closed. Requires walls on each side.',
        alternateTerrainType: MapTerrainType.ClosedDoor,
        alternateAssetRelativePath: toAssetRelativePath('closed_door.png'),
    },
};
