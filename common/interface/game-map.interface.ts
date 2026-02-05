import { Tile } from './tile.interface';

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

export interface GameMapInfo {
    readonly id: string;
    name: string;
    description: string;
    mapSize: string;
    gameType: string;
    isVisible: boolean;
    lastModified?: Date;
}

export interface GameMap {
    readonly id: string;
    name: string;
    description: string;
    readonly mapSize: string;
    readonly gameType: string;
    readonly isVisible: boolean;
    tiles: Tile[][];
    lastModified?: Date;
    previewImage?: string;
}

export interface GameMapUpdateCall {
    readonly id: string;
    name: string;
    description: string;
    tiles?: Tile[][];
}

export interface GameMapPreviewCall {
    previewImage: string;
}

export interface GameMapPreviewResponse extends GameMapPreviewCall {
    readonly id: string;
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
