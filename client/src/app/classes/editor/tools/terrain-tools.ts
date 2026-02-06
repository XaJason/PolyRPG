import { EditorTool } from '@app/classes/editor/tools/editor-tool';
import { ToolResult } from '@app/enums/editor/tool-result.enum';
import { TerrainTile } from '@app/interfaces/core/tiles';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap } from '@common/interface/game-map.interface';

export abstract class TerrainTool extends EditorTool {
    constructor(protected terrainTile: TerrainTile) {
        super();
    }

    protected placeTile(map: GameMap, point: Coordinate) {
        map.tiles[point.y][point.x].terrainType = this.terrainTile.type;
    }

    getType(): MapTerrainType {
        return this.terrainTile.type;
    }
}

// This abstraction might seem useless for now, but it will be needed for sprint 3,
// where the door tool needs to validate a few conditions before placing itself
export class DefaultTerrainTool extends TerrainTool {
    attemptPlaceTile(map: GameMap, point: Coordinate): ToolResult {
        this.placeTile(map, point);
        return ToolResult.Ok;
    }
}
