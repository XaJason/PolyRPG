import { MapTileObjectType } from '@common/enum/map-object-type.enums';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';

export interface Tile {
    textureUrl: string;
    name: string;
    description: string;
}

export interface TerrainTile extends Tile {
    type: MapTerrainType;
    alternateType?: MapTerrainType;
    alternateTextureUrl?: string;
}

export interface ObjectTile extends Tile {
    type: MapTileObjectType;
    maxInstances: number;
    tileSize: number;
}
