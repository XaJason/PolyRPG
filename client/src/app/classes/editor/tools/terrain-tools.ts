import { TileType } from '@common/enum/tile-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap } from '@common/interface/game-map.interface';
import { EditorTool, ToolResult } from './tool';

export class TerrainTool extends EditorTool {
    constructor(
        iconUrl: string,
        name: string,
        description: string,
        private type: TileType,
    ) {
        super(iconUrl, name, description);
    }

    placeTile(map: GameMap, point: Coordinate): [GameMap, ToolResult] {
        map.tiles[point.y][point.x] = this.type;
        return [map, ToolResult.OK];
    }
}

// TODO: Sprint 3: DoorTool
