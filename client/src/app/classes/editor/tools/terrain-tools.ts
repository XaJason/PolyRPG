import { TerrainTile } from '@app/interfaces/core/tiles';
import { TileType } from '@common/enum/tile-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap } from '@common/interface/game-map.interface';
import { EditorTool, ToolResult } from './tool';

export abstract class TerrainTool extends EditorTool {
    constructor(protected terrainTile: TerrainTile) {
        super(terrainTile);
    }

    getType(): TileType {
        return this.terrainTile.type;
    }
}

export class DefaultTerrainTool extends TerrainTool {
    placeTile(map: GameMap, point: Coordinate): ToolResult {
        map.tiles[point.y][point.x] = this.terrainTile.type;
        return ToolResult.OK;
    }
}
