import { PreviewFormat } from '../enum/preview-format.enum';
import { Tile } from './tile.interface';

export interface GameMapPreviewMetadata {
    previewUrl: string;
    previewVersion: string;
    previewFormat: PreviewFormat;
    previewUpdatedAt?: Date;
}

export interface GameMapCreationCall {
    name: string;
    description: string;
    mapSize: string;
    gameType: string;
    tiles: Tile[][];
}

export interface GameMapTemplate {
    readonly mapSize: string;
    readonly gameType: string;
    readonly tiles: Tile[][];
}

export interface GameMapInfo extends GameMapPreviewMetadata {
    readonly id: string;
    name: string;
    description: string;
    mapSize: string;
    gameType: string;
    isVisible: boolean;
    lastModified?: Date;
}

export interface GameMap {
    id: string;
    name: string;
    description: string;
    readonly mapSize: string;
    readonly gameType: string;
    readonly isVisible: boolean;
    tiles: Tile[][];
    lastModified?: Date;
    previewUrl?: string;
    previewVersion?: string;
    previewFormat?: PreviewFormat;
    previewUpdatedAt?: Date;
}

export interface GameMapUpdateCall {
    readonly id: string;
    name: string;
    description: string;
    tiles?: Tile[][];
}

export interface GameMapCreationResponse {
    readonly id: string;
}

export interface GameMapChangeVisibilityCall {
    isVisible: boolean;
}
export interface GameMapFilters {
    mapSize?: string;
    gameType?: string;
    isVisible?: boolean;
}
