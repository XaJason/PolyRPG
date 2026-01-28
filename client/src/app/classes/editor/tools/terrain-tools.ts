import { TerrainTile } from '@app/interfaces/core/tiles';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap } from '@common/interface/game-map.interface';
import { EditorTool, ToolResult } from './tool';

export abstract class TerrainTool extends EditorTool {
    constructor(protected terrainTile: TerrainTile) {
        super(terrainTile);
    }

    abstract placeTile(map: GameMap, point: Coordinate): [GameMap, ToolResult];
}

export class DefaultTerrainTool extends TerrainTool {
    placeTile(map: GameMap, point: Coordinate): [GameMap, ToolResult] {
        map.tiles[point.y][point.x] = this.terrainTile.type;
        return [map, ToolResult.OK];
    }
}

export class DoorTool extends TerrainTool {
    placeTile(map: GameMap, point: Coordinate): [GameMap, ToolResult] {
        if (map.tiles[point.y][point.x] === this.terrainTile.type) {
            // Closed door -> Open door
            if (this.terrainTile.alternateType !== undefined) map.tiles[point.y][point.x] = this.terrainTile.alternateType;
        } else {
            // Open door -> Closed door or Other tile -> Closed door
            map.tiles[point.y][point.x] = this.terrainTile.type;
            // }
        }
        return [map, ToolResult.OK];
    }
}
