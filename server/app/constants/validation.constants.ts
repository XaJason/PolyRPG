import { Direction } from '@app/model/schema/game-map/direction.interface';

export const MIN_GAME_MAP_LAND_TILE_RATIO = 0.5;

export const CARDINAL_DIRECTIONS: Direction[] = [
    { row: -1, col: 0 },
    { row: 1, col: 0 },
    { row: 0, col: -1 },
    { row: 0, col: 1 },
];
