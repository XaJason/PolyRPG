import { ObjectToolType } from '@app/enums/editor/tools/object-tool-type';
import { TileType } from '@common/enum/tile-type.enum';

export interface Tile {
    textureUrl: string;
    name: string;
    description: string;
}

export interface TerrainTile extends Tile {
    type: TileType;
    alternateType?: TileType;
    alternateTextureUrl?: string;
}

export interface ObjectTile extends Tile {
    type: ObjectToolType;
    maxInstances: number;
    tileSize: number;
}
