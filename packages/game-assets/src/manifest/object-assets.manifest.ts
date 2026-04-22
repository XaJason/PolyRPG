import { MapObjectType } from '@common/enum/map-object-type.enum';
import { toAssetRelativePath } from '../paths/asset-paths';

export interface ObjectAssetManifestEntry {
    objectType: MapObjectType;
    assetRelativePath: string;
    name: string;
    effect: string;
    editorDescription: string;
    tileSize: number;
    tiledAssetRelativePaths?: string[][];
}

export const OBJECT_ASSETS_MANIFEST: Record<MapObjectType, ObjectAssetManifestEntry> = {
    [MapObjectType.StartPoint]: {
        objectType: MapObjectType.StartPoint,
        assetRelativePath: toAssetRelativePath('start.png'),
        name: 'Start point',
        effect: 'Player start point. Respawn point. CTF objective.',
        editorDescription: 'Player starting point. Respawn point. CTF objective.',
        tileSize: 1,
    },
    [MapObjectType.HealthSanctuary]: {
        objectType: MapObjectType.HealthSanctuary,
        assetRelativePath: toAssetRelativePath('health_sanctuary.png'),
        name: 'Health sanctuary',
        effect: "Sanctuary that regenerates the player's health.",
        editorDescription: "Sanctuary that regenerates the player's health. Takes 2x2 tiles.",
        tileSize: 2,
        tiledAssetRelativePaths: [
            [toAssetRelativePath('health_sanctuary_tl.png'), toAssetRelativePath('health_sanctuary_tr.png')],
            [toAssetRelativePath('health_sanctuary_bl.png'), toAssetRelativePath('health_sanctuary_br.png')],
        ],
    },
    [MapObjectType.CombatSanctuary]: {
        objectType: MapObjectType.CombatSanctuary,
        assetRelativePath: toAssetRelativePath('combat_sanctuary.png'),
        name: 'Combat sanctuary',
        effect: "Sanctuary granting +1 attack and +1 defense bonus until the end of the player's next turn.",
        editorDescription: "Sanctuary granting a +1 attack and +1 defense bonus until the end of the player's next turn. Takes 2x2 tiles.",
        tileSize: 2,
        tiledAssetRelativePaths: [
            [toAssetRelativePath('combat_sanctuary_tl.png'), toAssetRelativePath('combat_sanctuary_tr.png')],
            [toAssetRelativePath('combat_sanctuary_bl.png'), toAssetRelativePath('combat_sanctuary_br.png')],
        ],
    },
    [MapObjectType.Flag]: {
        objectType: MapObjectType.Flag,
        assetRelativePath: toAssetRelativePath('flag.png'),
        name: 'Flag',
        effect: 'Flag to capture. CTF objective.',
        editorDescription: 'Flag to capture. CTF objective.',
        tileSize: 1,
    },
};
