import { Coordinate } from './coordinate.interface';

export interface GameMapTemplate {
    mapSize: string;
    gameType: string;
    tiles: number[][];
}

export interface GameMapCreationCall {
    name: string;
    description: string;
    mapSize: string;
    gameType: string;
    tiles: number[][];
    startPoints: Coordinate[];
    flags?: Coordinate[];
}

export interface GameMap {
    id: string;
    name: string;
    description: string;
    mapSize: string;
    gameType: string;
    isVisible: boolean;
    tiles: number[][];
    startPoints: Coordinate[];
    flags?: Coordinate[];
    healthSanctuaries?: Coordinate[];
    combatSanctuaries?: Coordinate[];
    lastModified?: Date;
    previewImage?: string;
}

export interface GameMapUpdateCall {
    id: string;
    isVisible?: boolean;
    tiles?: number[][];
    startPoints?: Coordinate[];
    flags?: Coordinate[];
    healthSanctuaries?: Coordinate[];
    combatSanctuaries?: Coordinate[];
}

export interface GameMapInfo {
    id: string;
    name: string;
    description: string;
    mapSize: string;
    gameType: string;
    isVisible: boolean;
    lastModified?: Date;
}

export interface GameMapPreviewCall {
    previewImage: string;
}

export interface GameMapPreviewResponse {
    id: string;
    previewImage: string;
}

export interface GameMapCreationResponse {
    id: string;
}

export interface GameMapChangeVisibilityCall {
    isVisible: boolean;
}
export interface GameMapFilters {
    mapSize?: string;
    gameType?: string;
    isVisible?: boolean;
}
