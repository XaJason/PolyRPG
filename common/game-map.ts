import {Coordinate} from "./coordinate"

export interface GameMap {
    id: number;
    name: string;
    description: string;
    mapSize: string;
    gameType: string;
    visibility: boolean;
    tiles: number[][];
    startPoints: Coordinate[];
    flags: Coordinate[];
    lastModified?: Date;
}
