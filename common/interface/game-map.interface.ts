import { Coordinate } from "./coordinate.interface";

export interface GameMap {
    id: string;
    name: string;
    description: string;
    mapSize: string;
    gameType: string;
    visibility: boolean;
    tiles: number[][];
    startPoints: Coordinate[];
    flags: Coordinate[];
    healthSanctuaries: Coordinate[];
    combatSanctuaries: Coordinate[];
    lastModified?: Date;
    previewImage?: string;
}

export interface GameMapInfo {
    id: string;
    name: string;
    description: string;
    mapSize: string;
    gameType: string;
    visibility: boolean;
    lastModified?: Date;
}

export interface GameMapPreview {
    id: string;
    name: string;
    previewImage?: string;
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
