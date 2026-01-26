import {Coordinate} from "./coordinate.interface"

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
    lastModified?: Date;
    previewImage?: string;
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

export interface GameMapPreview {
    id: string;
    previewImage: string;
}

export interface GameMapCreationCall {
    name: string;
    description: string;
    mapSize: string;
    gameType: string;
}

export interface GameMapCreationResponse {
    id: string;
}

export interface GameMapFilters {
    mapSize?: string;
    gameType?: string;
    isVisible?: boolean;
}
