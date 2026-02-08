import { Signal } from '@angular/core';
import { EditorTool } from '@app/classes/editor/tools/editor-tool';
import { ObjectTool, StartingPointTool as StartPointTool } from '@app/classes/editor/tools/object-tools';
import { DefaultTerrainTool, TerrainTool } from '@app/classes/editor/tools/terrain-tools';
import { ToolResult } from '@app/enums/editor/tool-result.enum';
import { ObjectTile, TerrainTile } from '@app/interfaces/core/tiles';
import { DEFAULT_TILE_TYPE } from '@common/constants';
import { MapObjectType } from '@common/enum/map-object-type.enums';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap } from '@common/interface/game-map.interface';
import { Observable } from 'rxjs';

export class ToolBox {
    private terrainTools: TerrainTool[] = [];
    private objectTools: ObjectTool[] = [];

    private activeTool: EditorTool | null = null;

    constructor(
        terrainTiles: TerrainTile[],
        objectTiles: ObjectTile[],
        gameMap$: Observable<GameMap>,
        private defaultTerrain: MapTerrainType = MapTerrainType.Ground,
    ) {
        this.initializeTerrainTools(terrainTiles);
        this.initializeObjectTools(objectTiles, gameMap$);
    }

    private initializeTerrainTools(terrainTiles: TerrainTile[]): void {
        for (const tile of terrainTiles) {
            if (tile.type === DEFAULT_TILE_TYPE) continue;

            const tool: TerrainTool = new DefaultTerrainTool(tile);
            this.terrainTools.push(tool);
        }
    }

    private initializeObjectTools(objectTiles: ObjectTile[], gameMap$: Observable<GameMap>): void {
        for (const tile of objectTiles) {
            let tool: ObjectTool;

            switch (tile.type) {
                case MapObjectType.StartPoint:
                    tool = new StartPointTool(tile, gameMap$);
                    break;
                default:
                    continue;
            }

            this.objectTools.push(tool);
        }
    }

    placeTile(map: GameMap, point: Coordinate, isDragging: boolean): ToolResult {
        if (!this.activeTool) return ToolResult.UNCHANGED;

        this.removeObject(map, point);

        if (this.isObjectToolActive()) {
            return this.placeObject(map, point, isDragging);
        } else {
            return this.activeTool.placeTile(map, point);
        }
    }

    private placeObject(map: GameMap, point: Coordinate, isDragging: boolean): ToolResult {
        if (!this.activeTool) return ToolResult.UNCHANGED;

        const activeObjectTool: ObjectTool = this.activeTool as ObjectTool;
        const remainingCount = activeObjectTool.remainingObjectsCount();

        if (isDragging) return ToolResult.UNCHANGED;

        if (this.isObjectOverlapping(map, point)) return ToolResult.IMPOSSIBLE;
        if (!this.isOverlappingDefaultTerrain(map, point)) return ToolResult.IMPOSSIBLE;

        const result = this.activeTool.placeTile(map, point);
        if (remainingCount === 1) {
            this.activeTool.setActive(false);
            this.activeTool = null;
        }
        return result;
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

    private isOverlappingDefaultTerrain(map: GameMap, point: Coordinate): boolean {
        const activeObjectTool: ObjectTool = this.activeTool as ObjectTool;

        for (let i = point.x; i < point.x + activeObjectTool.getTileSize(); i++) {
            for (let j = point.y; j < point.y + activeObjectTool.getTileSize(); j++) {
                if (map.tiles[j][i].terrainType !== this.defaultTerrain) return false;
            }
        }

        return true;
    }

    private isObjectToolActive(): boolean {
        return this.objectTools.includes(this.activeTool as ObjectTool);
    }

    removeTile(map: GameMap, point: Coordinate, isShiftDown: boolean): ToolResult {
        if (isShiftDown) return this.removeObject(map, point);
        else return this.removeTerrain(map, point);
    }

    private removeTerrain(map: GameMap, point: Coordinate): ToolResult {
        if (map.tiles[point.y][point.x].terrainType === this.defaultTerrain) return ToolResult.UNCHANGED;

        map.tiles[point.y][point.x].terrainType = this.defaultTerrain;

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

    private isValidToolSelection(tool: EditorTool): boolean {
        if (this.activeTool === null) return true;

        this.activeTool.setActive(false);

        if (this.activeTool !== tool) return true;

        this.activeTool = null;
        return false;
    }

    setActiveTerrainTool(tileType: MapTerrainType) {
        const tool = this.terrainTools.find((type) => type.getType() === tileType);
        if (!tool) return;

        if (!this.isValidToolSelection(tool)) return;

        tool.setActive(true);
        this.activeTool = tool;
    }

    setActiveObjectTool(objectType: MapObjectType) {
        const tool = this.objectTools.find((type) => type.getType() === objectType);
        if (!tool) return;

        if (!this.isValidToolSelection(tool) || tool.remainingObjectsCount() <= 0) return;

        tool.setActive(true);
        this.activeTool = tool;
    }

    getTerrainTools(): TerrainTool[] {
        return this.terrainTools;
    }

    getObjectTools(): ObjectTool[] {
        return this.objectTools;
    }

    getTerrainToolActive(tileType: MapTerrainType): Signal<boolean> | undefined {
        return this.terrainTools.find((type) => type.getType() === tileType)?.isActive();
    }

    getObjectToolActive(objectType: MapObjectType): Signal<boolean> | undefined {
        return this.objectTools.find((type) => type.getType() === objectType)?.isActive();
    }

    getObjectToolRemainingCount(objectType: MapObjectType): Signal<number> | undefined {
        return this.objectTools.find((type) => type.getType() === objectType)?.remainingObjectsCount;
    }

    getActiveTool(): EditorTool | null {
        return this.activeTool;
    }
}
