import { DestroyRef, Signal } from '@angular/core';
import { EditorTool } from '@app/classes/editor/tools/editor-tool';
import { ObjectTool } from '@app/classes/editor/tools/object-tool';
import { TerrainTool } from '@app/classes/editor/tools/terrain-tools/terrain-tool';
import { ToolResult } from '@app/enums/editor/tool-result.enum';
import { ObjectTile, TerrainTile } from '@app/interfaces/core/tiles.interface';
import { ToolBoxConfig } from '@app/interfaces/editor/tool-box-config.interface';
import { DEFAULT_TILE_TYPE } from '@common/common.constants';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap } from '@common/interface/game-map.interface';
import { Observable } from 'rxjs';
import { DefaultTerrainTool } from './terrain-tools/default-terrain-tool';
import { DoorTool } from './terrain-tools/door-tool';

export class ToolBox {
    private terrainTools: TerrainTool[] = [];
    private objectTools: ObjectTool[] = [];

    private activeTool: EditorTool | null = null;

    constructor(
        config: ToolBoxConfig,
        private defaultTerrain: MapTerrainType = MapTerrainType.Ground,
    ) {
        this.initializeTerrainTools(config.terrainTiles);
        this.initializeObjectTools(config.objectTiles, config.gameMap$, config.destroyRef);
    }

    private initializeTerrainTools(terrainTiles: TerrainTile[]): void {
        terrainTiles
            .filter((tile) => tile.type !== DEFAULT_TILE_TYPE) // Default terrain and walls don't need a tool, as they can be removed with the eraser
            .forEach((tile) => {
                let tool: TerrainTool;
                if (tile.type === MapTerrainType.ClosedDoor) {
                    tool = new DoorTool(tile);
                } else {
                    tool = new DefaultTerrainTool(tile);
                }

                this.terrainTools.push(tool);
            });
    }

    private initializeObjectTools(objectTiles: ObjectTile[], gameMap$: Observable<GameMap>, destroyRef: DestroyRef): void {
        objectTiles.forEach((tile) => {
            this.objectTools.push(new ObjectTool(tile, gameMap$, destroyRef));
        });
    }

    placeTile(map: GameMap, point: Coordinate, isDragging: boolean): ToolResult {
        if (!this.activeTool) return ToolResult.Unchanged;

        if (this.isObjectToolActive()) return this.placeObject(map, point, isDragging);

        if (this.isBlockingTerrainToolActive()) {
            this.removeObject(map, point);
        }
        return this.activeTool.attemptPlaceTile(map, point);
    }

    private isObjectToolActive(): boolean {
        return this.objectTools.includes(this.getActiveObjectTool());
    }

    private isBlockingTerrainToolActive(): boolean {
        if (!this.activeTool) return false;
        const terrainTool = this.activeTool as TerrainTool;
        return terrainTool.getType && this.isBlockingTerrain(terrainTool.getType());
    }

    private isBlockingTerrain(terrainType: MapTerrainType): boolean {
        return terrainType === MapTerrainType.Wall || terrainType === MapTerrainType.ClosedDoor || terrainType === MapTerrainType.OpenDoor;
    }

    private getActiveObjectTool(): ObjectTool {
        return this.activeTool as ObjectTool;
    }

    private placeObject(map: GameMap, point: Coordinate, isDragging: boolean): ToolResult {
        if (!this.activeTool) return ToolResult.Unchanged;

        // Objects cannot be placed from a drag operation
        if (isDragging) return ToolResult.Unchanged;

        if (!this.isValidObjectPlacement(map, point)) return ToolResult.Impossible;

        const activeObjectTool: ObjectTool = this.getActiveObjectTool();
        // Remaining count is taken before placing, due to a potential race condition with the signal
        const remainingCount = activeObjectTool.remainingObjectsCount();

        const result = this.activeTool.attemptPlaceTile(map, point);
        if (result !== ToolResult.Ok) return result;

        if (remainingCount === 1) {
            this.activeTool.setActive(false);
            this.activeTool = null;
        }

        return ToolResult.Ok;
    }

    private isValidObjectPlacement(map: GameMap, point: Coordinate): boolean {
        return !this.isOverlappingBlockingTerrain(map, point) && !this.isOverlappingObject(map, point);
    }

    // Objects can only be placed on valid terrain (grass, ice, water) - not on blocking terrain (walls, doors)
    private isOverlappingBlockingTerrain(map: GameMap, point: Coordinate): boolean {
        const activeObjectTool: ObjectTool = this.activeTool as ObjectTool;
        const tiles = map.tiles;

        for (let i = point.x; i < point.x + activeObjectTool.getTileSize(); i++) {
            for (let j = point.y; j < point.y + activeObjectTool.getTileSize(); j++) {
                const tile = tiles[j][i];
                if (this.isBlockingTerrain(tile.terrainType)) return true;
            }
        }

        return false;
    }

    // Objects cannot be placed on top of another of itself
    private isOverlappingObject(map: GameMap, point: Coordinate): boolean {
        const tile = map.tiles[point.y][point.x];
        return !!tile.object;
    }

    removeTile(map: GameMap, point: Coordinate, isShiftDown: boolean): ToolResult {
        return isShiftDown ? this.removeObject(map, point) : this.removeTerrain(map, point);
    }

    private removeTerrain(map: GameMap, point: Coordinate): ToolResult {
        const tile = map.tiles[point.y][point.x];
        if (tile.terrainType === this.defaultTerrain) return ToolResult.Unchanged;

        tile.terrainType = this.defaultTerrain;

        return ToolResult.Ok;
    }

    private removeObject(map: GameMap, point: Coordinate): ToolResult {
        const tileAtPoint = map.tiles[point.y][point.x];
        const object = tileAtPoint.object;
        if (!object) return ToolResult.Unchanged;

        // 1x1 object
        const originPoint = object.origin;
        if (!originPoint) {
            tileAtPoint.object = undefined;
            return ToolResult.Ok;
        }

        for (let i = originPoint.x; i < map.tiles[0].length; i++) {
            for (let j = originPoint.y; j < map.tiles.length; j++) {
                const tile = map.tiles[j][i];
                const currentOrigin = tile.object?.origin;
                if (!currentOrigin) break;

                const isPartOfSameObject = currentOrigin.x === originPoint.x && currentOrigin.y === originPoint.y;
                if (!isPartOfSameObject) break;

                tile.object = undefined;
            }
        }

        return ToolResult.Ok;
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
