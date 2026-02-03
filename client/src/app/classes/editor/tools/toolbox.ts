import { Signal } from '@angular/core';
import { ObjectToolType } from '@app/enums/editor/tools/object-tool-type';
import { ObjectTile, TerrainTile } from '@app/interfaces/core/tiles';
import { DEFAULT_TILE_TYPE } from '@common/constants';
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
            if (tile.type === DEFAULT_TILE_TYPE) continue;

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
            const activeObjectTool: ObjectTool = this.activeTool as ObjectTool;
            if (
                tool.containsObjectWithin(map, point, {
                    x: point.x + activeObjectTool.getTileSize() - 1,
                    y: point.y + activeObjectTool.getTileSize() - 1,
                })
            )
                return true;
        }

        return false;
    }

    private isObjectToolActive(): boolean {
        return this.objectTools.includes(this.activeTool as ObjectTool);
    }

    placeTile(map: GameMap, point: Coordinate, isDragging: boolean): ToolResult {
        if (!this.activeTool) return ToolResult.UNCHANGED;
        if (this.isObjectToolActive()) {
            if (isDragging) return ToolResult.UNCHANGED;
            if (this.isObjectOverlapping(map, point)) {
                return ToolResult.IMPOSSIBLE;
            }
        }

        const result = this.activeTool.placeTile(map, point);
        if (this.isObjectToolActive() && (this.activeTool as ObjectTool).remainingObjectsCount() === 0) {
            this.activeTool.setActive(false);
            this.activeTool = null;
        }
        return result;
    }

    private removeTerrain(map: GameMap, point: Coordinate): ToolResult {
        if (map.tiles[point.y][point.x] === this.defaultTerrain) return ToolResult.UNCHANGED;

        map.tiles[point.y][point.x] = this.defaultTerrain;

        return ToolResult.OK;
    }

    private removeObject(map: GameMap, point: Coordinate): ToolResult {
        let modified = false;

        for (const tool of this.objectTools) {
            const result = tool.removeTile(map, point);
            if (!modified && result === ToolResult.OK) {
                modified = true;
            }
        }

        return modified ? ToolResult.OK : ToolResult.UNCHANGED;
    }

    removeTile(map: GameMap, point: Coordinate, isShiftDown: boolean): ToolResult {
        if (isShiftDown) return this.removeObject(map, point);
        else return this.removeTerrain(map, point);
    }

    getTerrainTools(): TerrainTool[] {
        return this.terrainTools;
    }

    private attemptToSetTool(tool: EditorTool): boolean {
        if (this.activeTool !== null) {
            if (this.activeTool === tool) {
                this.activeTool.setActive(false);
                this.activeTool = null;
                return false;
            }

            this.activeTool.setActive(false);
        }

        return true;
    }

    setActiveTerrainTool(tileType: TileType) {
        const tool = this.terrainTools.find((type) => type.getType() === tileType);
        if (!tool) return;

        if (this.attemptToSetTool(tool)) {
            tool.setActive(true);
            this.activeTool = tool;
        }
    }

    getTerrainToolActive(tileType: TileType): Signal<boolean> | undefined {
        return this.terrainTools.find((type) => type.getType() === tileType)?.isActive();
    }

    getObjectTools(): ObjectTool[] {
        return this.objectTools;
    }

    setActiveObjectTool(objectType: ObjectToolType) {
        const tool = this.objectTools.find((type) => type.getType() === objectType);
        if (!tool) return;

        if (this.attemptToSetTool(tool) && tool.remainingObjectsCount() > 0) {
            tool.setActive(true);
            this.activeTool = tool;
        }
    }

    getObjectToolActive(objectType: ObjectToolType): Signal<boolean> | undefined {
        return this.objectTools.find((type) => type.getType() === objectType)?.isActive();
    }

    getObjectToolRemainingCount(objectType: ObjectToolType): Signal<number> | undefined {
        return this.objectTools.find((type) => type.getType() === objectType)?.remainingObjectsCount;
    }
}
