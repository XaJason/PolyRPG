import { TerrainTile } from '@app/interfaces/core/tiles';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap } from '@common/interface/game-map.interface';
import { EditorTool, ToolResult } from './tool';

export abstract class TerrainTool extends EditorTool {
    constructor(protected terrainTile: TerrainTile) {
        super(terrainTile);
    }
}

export class DefaultTerrainTool extends TerrainTool {
    placeTile(map: GameMap, point: Coordinate): ToolResult {
        map.tiles[point.y][point.x] = this.terrainTile.type;
        return ToolResult.OK;
    }
}

export class DoorTool extends TerrainTool {
    placeTile(map: GameMap, point: Coordinate, isDragging: boolean): ToolResult {
        // if (!this.isValidPosition(map, point)) return ToolResult.IMPOSSIBLE;

        if (map.tiles[point.y][point.x] === this.terrainTile.type) {
            if (isDragging) return ToolResult.UNCHANGED;
            // Closed door -> Open door
            if (this.terrainTile.alternateType !== undefined) map.tiles[point.y][point.x] = this.terrainTile.alternateType;
        } else if (isDragging && map.tiles[point.y][point.x] === this.terrainTile.alternateType) {
            return ToolResult.UNCHANGED;
        } else {
            // Open door -> Closed door or Other tile -> Closed door
            map.tiles[point.y][point.x] = this.terrainTile.type;
        }
        return ToolResult.OK;
    }

    // private isValidPosition(map: GameMap, point: Coordinate): boolean {
    //     // "Je ne peux pas placer les portes sur le bord de la grille"
    //     if (point.x < 1 || point.x >= map.tiles[0].length - 1 || point.y < 1 || point.y >= map.tiles.length - 1) return false;

    //     const up = map.tiles[point.y - 1][point.x];
    //     const down = map.tiles[point.y + 1][point.x];
    //     const left = map.tiles[point.y][point.x - 1];
    //     const right = map.tiles[point.y][point.x + 1];

    //     const verticalWallsHorizontalGround = (up === TileType.WALL && down === TileType.WALL) &&
    //         (left === TileType.GROUND && right === TileType.GROUND);
    //     const verticalGroundHorizontalWalls = (up === TileType.GROUND && down === TileType.GROUND) &&
    //         (left === TileType.WALL && right === TileType.WALL);

    //     return verticalWallsHorizontalGround || verticalGroundHorizontalWalls;
    // }
}
