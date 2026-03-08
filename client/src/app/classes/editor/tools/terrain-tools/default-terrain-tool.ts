import { ToolResult } from '@app/enums/editor/tool-result.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap } from '@common/interface/game-map.interface';
import { TerrainTool } from './terrain-tool';

// This abstraction might seem useless for now, but it will be needed for sprint 3,
// where the door tool needs to validate a few conditions before placing itself
export class DefaultTerrainTool extends TerrainTool {
    public attemptPlaceTile(map: GameMap, point: Coordinate): ToolResult {
        this.placeTile(map, point);
        return ToolResult.Ok;
    }
}
