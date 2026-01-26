import { GameType } from '@common/enum/game-type.enum';
import { TileType } from '@common/enum/tile-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap } from '@common/interface/game-map.interface';
import { Settings } from '@common/interface/settings.interface';
import { FlagTool, ObjectTool, StartingPointTool } from './object-tools';
import { TerrainTool } from './terrain-tools';
import { EditorTool, ToolResult } from './tool';

export class ToolBox {
    private terrainTools: TerrainTool[] = [];
    private objectTools: ObjectTool[] = [];

    private activeTool: EditorTool | null = null;

    constructor(
        settings: Settings,
        gameMap: GameMap,
        private defaultTerrain: TileType = TileType.GROUND,
    ) {
        this.initTileTools();
        this.initObjectTools(settings, gameMap);
    }

    private initTileTools(): void {
        this.terrainTools.push(new TerrainTool('tools/ground.png', 'Ground Tool', 'Places ground tiles at the specified location.', TileType.GROUND));
        this.terrainTools.push(new TerrainTool('tools/wall.png', 'Wall Tool', 'Places wall tiles at the specified location.', TileType.WALL));
        this.terrainTools.push(new TerrainTool('tools/ice.png', 'Ice Tool', 'Places ice tiles at the specified location.', TileType.ICE));
        this.terrainTools.push(new TerrainTool('tools/water.png', 'Water Tool', 'Places water tiles at the specified location.', TileType.WATER));
        this.terrainTools.push(new TerrainTool('tools/door.png', 'Door Tool', 'Places a door at the specified location.', TileType.DOOR));
    }

    private initObjectTools(settings: Settings, gameMap: GameMap): void {
        this.objectTools.push(
            new StartingPointTool(
                'tools/starting-point.png',
                'Starting Point Tool',
                'Places a starting point at the specified location.',
                settings.mapSize[gameMap.mapSize].maxSpawns,
            ),
        );
        if (gameMap.gameType === GameType.CTF)
            this.objectTools.push(new FlagTool('tools/flag.png', 'Flag Tool', 'Places flags at the specified location.'));
    }

    placeTile(map: GameMap, point: Coordinate, fromDrag: boolean): [GameMap, ToolResult] {
        if (!this.activeTool) return [map, ToolResult.UNCHANGED];
        if (fromDrag && this.objectTools.includes(this.activeTool as ObjectTool)) return [map, ToolResult.UNCHANGED];

        if (this.activeTool) return this.activeTool.placeTile(map, point);
        else return [map, ToolResult.UNCHANGED];
    }

    private removeTerrain(map: GameMap, point: Coordinate): [GameMap, ToolResult] {
        if (map.tiles[point.y][point.x] === this.defaultTerrain) return [map, ToolResult.UNCHANGED];

        const modifiedMap = map;

        modifiedMap.tiles[point.y][point.x] = this.defaultTerrain;

        return [modifiedMap, ToolResult.OK];
    }

    private removeObject(map: GameMap, point: Coordinate): [GameMap, ToolResult] {
        let modified = false;
        let modifiedMap = map;

        for (const tool of this.objectTools) {
            let result;
            [modifiedMap, result] = tool.removeTile(modifiedMap, point);
            if (!modified && result === ToolResult.OK) {
                modified = true;
            }
        }

        return [modifiedMap, modified ? ToolResult.OK : ToolResult.UNCHANGED];
    }

    removeTile(map: GameMap, point: Coordinate, isShiftDown: boolean): [GameMap, ToolResult] {
        if (isShiftDown) return this.removeObject(map, point);
        else return this.removeTerrain(map, point);
    }

    getTerrainTools(): TerrainTool[] {
        return this.terrainTools;
    }

    setActiveTerrainTool(index: number) {
        if (this.activeTool === this.terrainTools.at(index)) return;

        this.activeTool?.setActive(false);

        this.terrainTools.at(index)?.setActive(true);
        this.activeTool = this.terrainTools.at(index) ?? null;
    }

    getObjectTools(): ObjectTool[] {
        return this.objectTools;
    }

    setActiveObjectTool(index: number) {
        if (this.activeTool === this.objectTools.at(index)) return;

        this.activeTool?.setActive(false);

        this.objectTools.at(index)?.setActive(true);
        this.activeTool = this.objectTools.at(index) ?? null;
    }
}
