import { GameType } from '@common/enum/game-type.enum';
import { TileType } from '@common/enum/tile-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap } from '@common/interface/game-map.interface';
import { Settings } from '@common/interface/settings.interface';
import { Observable } from 'rxjs';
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
        gameMap$: Observable<GameMap>,
        private defaultTerrain: TileType = TileType.GROUND,
    ) {
        this.initTileTools();
        this.initObjectTools(settings, gameMap, gameMap$);
    }

    private initTileTools(): void {
        this.terrainTools.push(new TerrainTool('editor/ground.png', 'Outil terre', "Placer une tuile terre à l'endroit spécifié.", TileType.GROUND));
        this.terrainTools.push(new TerrainTool('editor/wall.png', 'Outil mur', "Placer une tuile mur à l'endroit spécifié.", TileType.WALL));
        this.terrainTools.push(new TerrainTool('editor/ice.png', 'Outil glace', "Placer une tuile glace à l'endroit spécifié.", TileType.ICE));
        this.terrainTools.push(new TerrainTool('editor/water.png', 'Outil eau', "Placer une tuile eau à l'endroit spécifié.", TileType.WATER));
        this.terrainTools.push(new TerrainTool('editor/door.png', 'Outil porte', "Placer une tuile porte à l'endroit spécifié.", TileType.DOOR));
    }

    private initObjectTools(settings: Settings, gameConfig: GameMap, gameMap$: Observable<GameMap>): void {
        this.objectTools.push(
            new StartingPointTool(
                'editor/starting-point.png',
                'Outil point de départ',
                "Placer un point de départ à l'endroit spécifié, jusqu'à épuisement.",
                settings.mapSize[gameConfig.mapSize].maxSpawns,
                gameMap$,
            ),
        );
        if (gameConfig.gameType === GameType.CTF) {
            this.objectTools.push(new FlagTool('editor/flag.png', 'Outil drapeau', "Placer un drapeau à l'endroit spécifié.", 1, gameMap$));
        }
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
