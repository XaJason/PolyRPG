import { ToolResult } from '@app/enums/editor/tool-result.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap } from '@common/interface/game-map.interface';
import { TerrainTool } from './terrain-tool';

export class DoorTool extends TerrainTool {
    attemptPlaceTile(map: GameMap, point: Coordinate): ToolResult {
        const tile = map.tiles[point.y][point.x];
        if (this.isValidDoorPlacement(map, point)) {
            if (tile.terrainType === this.terrainTile.type) {
                this.placeAlternativeTile(map, point);
            } else {
                this.placeTile(map, point);
            }
            return ToolResult.Ok;
        }
        return ToolResult.Impossible;
    }

    private isValidDoorPlacement(map: GameMap, point: Coordinate): boolean {
        if (point.x <= 0 || point.y <= 0) return false;
        if (point.x >= map.tiles[0].length - 1 || point.y >= map.tiles.length - 1) return false;

        return true;
    }
}
