import { ObjectToolType } from '@app/enums/editor/tools/object-tool-type';
import { ObjectTile, TerrainTile } from '@app/interfaces/core/tiles';
import { TileType } from '@common/enum/tile-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap } from '@common/interface/game-map.interface';
import { Observable } from 'rxjs';
import { FlagTool, ObjectTool, StartingPointTool } from './object-tools';
import { CombatSanctuaryTool, HealthSanctuaryTool } from './sanctuary-tools';
import { DefaultTerrainTool, DoorTool, TerrainTool } from './terrain-tools';
import { EditorTool, ToolResult } from './tool';

export class ToolBox {
    private terrainTools: TerrainTool[] = [];
    private objectTools: ObjectTool[] = [];

    private activeTool: EditorTool | null = null;

    constructor(
        terrainTiles: TerrainTile[],
        objectTiles: ObjectTile[],
        gameMap$: Observable<GameMap>,
        private defaultTerrain: TileType = TileType.GROUND,
    ) {
        this.initializeTerrainTools(terrainTiles);
        this.initializeObjectTools(objectTiles, gameMap$);
    }

    private initializeTerrainTools(terrainTiles: TerrainTile[]): void {
        for (const tile of terrainTiles) {
            let tool: TerrainTool;

            if (tile.type === TileType.DOOR) {
                tool = new DoorTool(tile);
            } else {
                tool = new DefaultTerrainTool(tile);
            }

            this.terrainTools.push(tool);
        }
    }

    private initializeObjectTools(objectTiles: ObjectTile[], gameMap$: Observable<GameMap>): void {
        for (const tile of objectTiles) {
            let tool: ObjectTool;

            switch (tile.type) {
                case ObjectToolType.StartingPoint:
                    tool = new StartingPointTool(tile, gameMap$);
                    break;
                case ObjectToolType.Flag:
                    tool = new FlagTool(tile, gameMap$);
                    break;
                case ObjectToolType.HealthSanctuary:
                    tool = new HealthSanctuaryTool(tile, gameMap$);
                    break;
                case ObjectToolType.CombatSanctuary:
                    tool = new CombatSanctuaryTool(tile, gameMap$);
                    break;
            }

            this.objectTools.push(tool);
        }
    }

    private isObjectOverlapping(map: GameMap, point: Coordinate): boolean {
        for (const tool of this.objectTools) {
            if (tool.containsObjectWithin(map, point, { x: point.x + tool.getTileSize() - 1, y: point.y + tool.getTileSize() - 1 })) return true;
        }

        return false;
    }

    placeTile(map: GameMap, point: Coordinate, fromDrag: boolean): [GameMap, ToolResult] {
        if (!this.activeTool) return [map, ToolResult.UNCHANGED];
        if (this.objectTools.includes(this.activeTool as ObjectTool)) {
            if (fromDrag) return [map, ToolResult.UNCHANGED];
            if (this.isObjectOverlapping(map, point)) {
                return [map, ToolResult.IMPOSSIBLE];
            }
        }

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
        if (index < this.terrainTools.length) {
            if (this.activeTool !== null) {
                if (this.activeTool === this.terrainTools.at(index)) {
                    this.activeTool?.setActive(false);
                    this.activeTool = null;
                    return;
                }

                this.activeTool?.setActive(false);
            }

            this.terrainTools.at(index)?.setActive(true);
            this.activeTool = this.terrainTools.at(index) ?? null;
        }
    }

    getObjectTools(): ObjectTool[] {
        return this.objectTools;
    }

    setActiveObjectTool(index: number) {
        if (index < this.objectTools.length) {
            if (this.activeTool !== null) {
                if (this.activeTool === this.objectTools.at(index)) {
                    this.activeTool?.setActive(false);
                    this.activeTool = null;
                    return;
                }

                this.activeTool?.setActive(false);
            }

            const newTool = this.objectTools.at(index);
            if (newTool !== undefined && newTool?.remainingObjectsCount() > 0) {
                newTool.setActive(true);
                this.activeTool = newTool;
            }
        }
    }
}
