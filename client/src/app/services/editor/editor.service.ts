import { HttpErrorResponse } from '@angular/common/http';
import { DestroyRef, inject, Injectable, Signal } from '@angular/core';
import { ToolBox } from '@app/classes/editor/tools/toolbox';
import { ToolResult } from '@app/enums/editor/tool-result.enum';
import { ObjectTile, TerrainTile } from '@app/interfaces/core/tiles.interface';
import { MouseButtonState } from '@app/interfaces/editor/mouse-button-state.interface';
import { GameMapService } from '@app/services/game-map/game-map.service';
import { MAP_SIZES_INFOS } from '@common/constants';
import { ErrorType } from '@common/enum/error-type.enum';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap, GameMapCreationCall, GameMapCreationResponse, GameMapTemplate, GameMapUpdateCall } from '@common/interface/game-map.interface';
import { MapSizeSetting } from '@common/interface/map-sizes-infos.interface';
import { Message } from '@common/interface/message.interface';
import { BehaviorSubject, catchError, Observable, switchMap, throwError } from 'rxjs';

const TERRAIN_TILES: TerrainTile[] = [
    {
        textureUrl: 'assets/tiles/grass.png',
        name: 'Gazon',
        description: "Outil Gazon: Placer une tuile gazon à l'endroit spécifié.",
        type: MapTerrainType.Ground,
    },
    {
        textureUrl: 'assets/tiles/brick.png',
        name: 'Mur',
        description: 'Bloque les déplacements. Requis pour placer des portes.',
        type: MapTerrainType.Wall,
    },
    {
        textureUrl: 'assets/tiles/ice.png',
        name: 'Glace',
        description: 'Gratuit (0 pt), mais -2 pts attaque/défense en combat.',
        type: MapTerrainType.Ice,
    },
    {
        textureUrl: 'assets/tiles/water.png',
        name: 'Eau',
        description: 'Coute 2 pts de mouvement.',
        type: MapTerrainType.Water,
    },
];

const STORED_MAP_KEY = 'initialMap';

@Injectable({
    providedIn: 'root',
})
export class EditorService {
    private readonly gameMapService = inject(GameMapService);
    private readonly destroyRef = inject(DestroyRef);

    private gameMap: GameMap = {
        id: '',
        name: '',
        description: '',
        mapSize: MapSize.Size10X10,
        gameType: '',
        isVisible: true,
        tiles: [],
    };
    private gameMapSubject: BehaviorSubject<GameMap> = new BehaviorSubject<GameMap>(this.gameMap);
    readonly gameMap$: Observable<GameMap> = this.gameMapSubject.asObservable();

    private terrainTiles: TerrainTile[] = TERRAIN_TILES;
    private objectTiles: ObjectTile[] = [];
    private mapConfig: MapSizeSetting = MAP_SIZES_INFOS[MapSize.Size10X10];

    private toolBox: ToolBox = new ToolBox({
        terrainTiles: this.terrainTiles,
        objectTiles: this.objectTiles,
        gameMap$: this.gameMap$,
        destroyRef: this.destroyRef,
    });

    private creatingNewMap: boolean = false;

    initialize(fetchedMap: GameMap): void {
        if (this.isCreatingNewMap()) {
            this.gameMap = {
                ...(fetchedMap as GameMapTemplate),
                id: '',
                name: '',
                description: '',
                isVisible: true,
            };
        } else {
            this.gameMap = fetchedMap;
        }

        this.updateGameMap(this.gameMap);

        this.mapConfig = MAP_SIZES_INFOS[this.gameMap.mapSize as MapSize];

        this.initializeAvailableTiles();

        this.toolBox = new ToolBox({
            terrainTiles: this.terrainTiles,
            objectTiles: this.objectTiles,
            gameMap$: this.gameMap$,
            destroyRef: this.destroyRef,
        });

        // Store the initial map for future reinitializations
        sessionStorage.setItem(STORED_MAP_KEY, JSON.stringify(this.gameMap));
    }

    private initializeAvailableTiles(): void {
        this.objectTiles = [];

        this.objectTiles.push({
            textureUrl: 'assets/tiles/start.png',
            name: 'Point de départ',
            description: 'Point de départ du joueur. Point de réapparition. Objectif CTF.',
            maxInstances: this.mapConfig.maxStartPoints,
            tileSize: 1,
            type: MapObjectType.StartPoint,
        });
    }

    handleDrag(point: Coordinate, mouseButtonState: MouseButtonState, isDragging: boolean): ToolResult {
        if (mouseButtonState.isRightClickDown) return this.rightClick(point, mouseButtonState.isShiftDown);
        else if (mouseButtonState.isLeftClickDown) return this.leftClick(point, isDragging);

        return ToolResult.Unchanged;
    }

    private leftClick(point: Coordinate, isDragging: boolean): ToolResult {
        const result = this.toolBox.placeTile(this.gameMap, point, isDragging);
        if (result === ToolResult.Ok) this.updateGameMap(this.gameMap);

        return result;
    }

    private rightClick(point: Coordinate, isShiftDown: boolean): ToolResult {
        const result = this.toolBox.removeTile(this.gameMap, point, isShiftDown);
        if (result === ToolResult.Ok) this.updateGameMap(this.gameMap);

        return result;
    }

    isInputValid(): boolean {
        return this.gameMap.name !== '' && this.gameMap.description !== '';
    }

    updateFields(name: string, description: string): void {
        this.gameMap.name = name;
        this.gameMap.description = description;

        this.updateGameMap(this.gameMap);
    }

    saveMap(mapPreviewImage: string): Observable<Message> {
        if (this.creatingNewMap) {
            return this.requestNewMap().pipe(
                switchMap((response: GameMapCreationResponse) => {
                    this.onNewMapCreated(response.id);

                    return this.gameMapService.updateGameMapPreview(this.gameMap.id, mapPreviewImage);
                }),
                catchError((err) => {
                    return throwError(() => err);
                }),
            );
        } else {
            return this.sendMapUpdate().pipe(
                switchMap(() => {
                    return this.gameMapService.updateGameMapPreview(this.gameMap.id, mapPreviewImage);
                }),
                catchError((error: HttpErrorResponse) => {
                    if (error.error.type === ErrorType.NotFound) {
                        this.setCreatingNewMap(true);
                        return this.saveMap(mapPreviewImage);
                    }

                    return throwError(() => error);
                }),
            );
        }
    }

    private requestNewMap(): Observable<GameMapCreationResponse> {
        const creationCall: GameMapCreationCall = {
            ...this.gameMap,
        };

        return this.gameMapService.createGameMap(creationCall);
    }

    private onNewMapCreated(id: string): void {
        this.gameMap.id = id;
        this.updateGameMap(this.gameMap);

        this.setCreatingNewMap(false);
    }

    private sendMapUpdate(): Observable<Message> {
        const updateCall: GameMapUpdateCall = {
            id: this.gameMap.id,
            name: this.gameMap.name,
            description: this.gameMap.description,
            tiles: this.gameMap.tiles,
        };

        return this.gameMapService.updateGameMap(this.gameMap.id, updateCall);
    }

    reinitializeMap(): [string, string] {
        const initialMap: string | null = sessionStorage.getItem(STORED_MAP_KEY);

        if (initialMap) {
            this.updateGameMap(JSON.parse(initialMap) as GameMap);
        }

        return [this.gameMap.name, this.gameMap.description];
    }

    private updateGameMap(map: GameMap): void {
        this.gameMap = map;
        this.gameMapSubject.next(this.gameMap);
    }

    setCreatingNewMap(state: boolean): void {
        this.creatingNewMap = state;
    }

    isCreatingNewMap(): boolean {
        return this.creatingNewMap;
    }

    getTerrainTiles(): TerrainTile[] {
        return this.terrainTiles;
    }

    getObjectTiles(): ObjectTile[] {
        return this.objectTiles;
    }

    getToolBox(): ToolBox {
        return this.toolBox;
    }

    getGameMap(): GameMap {
        return this.gameMap;
    }

    getMapConfig(): MapSizeSetting {
        return this.mapConfig;
    }

    getTerrainToolActive(type: MapTerrainType): Signal<boolean> | undefined {
        return this.toolBox.getTerrainToolActive(type);
    }

    getObjectToolActive(type: MapObjectType): Signal<boolean> | undefined {
        return this.toolBox.getObjectToolActive(type);
    }

    getObjectToolRemainingCount(type: MapObjectType): Signal<number> | undefined {
        return this.toolBox.getObjectToolRemainingCount(type);
    }

    setActiveTerrainTool(type: MapTerrainType): void {
        this.toolBox.setActiveTerrainTool(type);
    }

    setActiveObjectTool(type: MapObjectType): void {
        this.toolBox.setActiveObjectTool(type);
    }

    isAnyToolActive(): boolean {
        return this.toolBox.getActiveTool() !== null;
    }
}
