import { MOVEMENTS } from '@common/common.constants';
import { Direction } from '@common/enum/direction.enum';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap } from '@common/interface/game-map.interface';
import { Player } from '@common/interface/player.interface';
import { Tile } from '@common/interface/tile.interface';

export function isCardinalDirection(direction: Coordinate): boolean {
    return Object.values(MOVEMENTS).some((movement) => movement.x === direction.x && movement.y === direction.y);
}

export function getStartingPositions(map: GameMap): Coordinate[] {
    const startingPositions: Coordinate[] = [];
    const tiles: Tile[][] = map.tiles;
    for (let i = 0; i < tiles.length; i++) {
        for (let j = 0; j < tiles[i].length; j++) {
            if (!tiles[i][j].object) continue;
            if (tiles[i][j].object.type !== MapObjectType.StartPoint) continue;

            startingPositions.push({
                x: i,
                y: j,
            });
        }
    }

    return startingPositions;
}

export function getTargetPosition(player: Player, direction: Direction): Coordinate {
    return {
        x: player.state.position.x + MOVEMENTS[direction].x,
        y: player.state.position.y + MOVEMENTS[direction].y,
    };
}

export function isOutOfBounds(neighbor: Coordinate, rows: number, cols: number): boolean {
    const isRowOutOfBounds = neighbor.x < 0 || neighbor.x >= rows;
    const isColOutOfBounds = neighbor.y < 0 || neighbor.y >= cols;

    return isRowOutOfBounds || isColOutOfBounds;
}
