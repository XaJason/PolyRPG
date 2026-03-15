import { HttpErrorResponse } from '@angular/common/http';
import { DestroyRef, inject, Injectable, Signal } from '@angular/core';
import { ToolBox } from '@app/classes/editor/tools/toolbox';
import { EDITOR_STORED_MAP_KEY, EDITOR_TERRAIN_TILES } from '@app/constants/editor.constants';
import { ToolResult } from '@app/enums/editor/tool-result.enum';
import { ObjectTile, TerrainTile } from '@app/interfaces/core/tiles.interface';
import { MouseButtonState } from '@app/interfaces/editor/mouse-button-state.interface';
import { Message } from '@app/interfaces/message.interface';
import { GameMapService } from '@app/services/game-map/game-map.service';
import { createEditorStartPointTile } from '@app/utils/editor-tile.utils';
import { MAP_SIZES_INFOS } from '@common/constants';
import { ErrorType } from '@common/enum/error-type.enum';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap, GameMapCreationCall, GameMapCreationResponse, GameMapTemplate, GameMapUpdateCall } from '@common/interface/game-map.interface';
import { MapSizeSetting } from '@common/interface/map-sizes-infos.interface';
import { BehaviorSubject, catchError, Observable, switchMap, throwError } from 'rxjs';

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
    public readonly gameMap$: Observable<GameMap> = this.gameMapSubject.asObservable();

    private terrainTiles: TerrainTile[] = EDITOR_TERRAIN_TILES;
    private objectTiles: ObjectTile[] = [];
    private mapConfig: MapSizeSetting = MAP_SIZES_INFOS[MapSize.Size10X10];

    private toolBox: ToolBox = new ToolBox({
        terrainTiles: this.terrainTiles,
        objectTiles: this.objectTiles,
        gameMap$: this.gameMap$,
        destroyRef: this.destroyRef,
    });

    private creatingNewMap: boolean = false;

    public initialize(fetchedMap: GameMap): void {
        this.gameMap = this.resolveInitialMap(fetchedMap);
        this.updateGameMap(this.gameMap);
        this.mapConfig = MAP_SIZES_INFOS[this.gameMap.mapSize as MapSize];
        this.initializeAvailableTiles();
        this.rebuildToolBox();
        // Store the initial map for future reinitializations
        sessionStorage.setItem(EDITOR_STORED_MAP_KEY, JSON.stringify(this.gameMap));
    }

    private resolveInitialMap(fetchedMap: GameMap): GameMap {
        if (!this.isCreatingNewMap()) {
            return fetchedMap;
        }

        return {
            ...(fetchedMap as GameMapTemplate),
            id: '',
            name: '',
            description: '',
            isVisible: true,
        };
    }

    private rebuildToolBox(): void {
        this.toolBox = new ToolBox({
            terrainTiles: this.terrainTiles,
            objectTiles: this.objectTiles,
            gameMap$: this.gameMap$,
            destroyRef: this.destroyRef,
        });
    }

    private initializeAvailableTiles(): void {
        this.objectTiles = [];

        this.objectTiles.push(createEditorStartPointTile(this.mapConfig.maxStartPoints));
    }

    public handleDrag(point: Coordinate, mouseButtonState: MouseButtonState, isDragging: boolean): ToolResult {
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

    public isInputValid(): boolean {
        return this.gameMap.name !== '' && this.gameMap.description !== '';
    }

    public updateFields(name: string, description: string): void {
        this.gameMap.name = name;
        this.gameMap.description = description;

        this.updateGameMap(this.gameMap);
    }

    public saveMap(mapPreviewImage: string): Observable<Message> {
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

    public reinitializeMap(): [string, string] {
        const initialMap: string | null = sessionStorage.getItem(EDITOR_STORED_MAP_KEY);

        if (initialMap) {
            this.updateGameMap(JSON.parse(initialMap) as GameMap);
        }

        return [this.gameMap.name, this.gameMap.description];
    }

    private updateGameMap(map: GameMap): void {
        this.gameMap = map;
        this.gameMapSubject.next(this.gameMap);
    }

    public setCreatingNewMap(state: boolean): void {
        this.creatingNewMap = state;
    }

    public isCreatingNewMap(): boolean {
        return this.creatingNewMap;
    }

    public getTerrainTiles(): TerrainTile[] {
        return this.terrainTiles;
    }

    public getObjectTiles(): ObjectTile[] {
        return this.objectTiles;
    }

    public getToolBox(): ToolBox {
        return this.toolBox;
    }

    public getGameMap(): GameMap {
        return this.gameMap;
    }

    public getMapConfig(): MapSizeSetting {
        return this.mapConfig;
    }

    public getTerrainToolActive(type: MapTerrainType): Signal<boolean> | undefined {
        return this.toolBox.getTerrainToolActive(type);
    }

    public getObjectToolActive(type: MapObjectType): Signal<boolean> | undefined {
        return this.toolBox.getObjectToolActive(type);
    }

    public getObjectToolRemainingCount(type: MapObjectType): Signal<number> | undefined {
        return this.toolBox.getObjectToolRemainingCount(type);
    }

    public setActiveTerrainTool(type: MapTerrainType): void {
        this.toolBox.setActiveTerrainTool(type);
    }

    public setActiveObjectTool(type: MapObjectType): void {
        this.toolBox.setActiveObjectTool(type);
    }

    public isAnyToolActive(): boolean {
        return this.toolBox.getActiveTool() !== null;
    }
}
