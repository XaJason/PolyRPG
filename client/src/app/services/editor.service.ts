import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { ToolBox } from '@app/classes/editor/tools/toolbox';
import { ObjectToolType } from '@app/enums/editor/object-tool-type.enum';
import { ToolResult } from '@app/enums/editor/tool-result.enum';
import { ObjectTile, TerrainTile } from '@app/interfaces/core/tiles';
import { MAP_SIZES_INFOS } from '@common/constants';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { TileType } from '@common/enum/tile-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap, GameMapCreationCall, GameMapCreationResponse, GameMapTemplate, GameMapUpdateCall } from '@common/interface/game-map.interface';
import { MapSizeSetting } from '@common/interface/map-sizes-infos.interface';
import { Message } from '@common/interface/message.interface';
import { environment } from '@env/environment';
import { BehaviorSubject, catchError, Observable, switchMap, throwError } from 'rxjs';

const TERRAIN_TILES: TerrainTile[] = [
    {
        textureUrl: 'assets/tiles/grass.png',
        name: 'Gazon',
        description: "Outil Gazon: Placer une tuile gazon à l'endroit spécifié.",
        type: TileType.Ground,
    },
    {
        textureUrl: 'assets/tiles/brick.png',
        name: 'Mur',
        description: "Outil Mur: Placer une tuile mur à l'endroit spécifié.",
        type: TileType.Wall,
    },
    {
        textureUrl: 'assets/tiles/ice.png',
        name: 'Glace',
        description: "Outil Glace: Placer une tuile glace à l'endroit spécifié.",
        type: TileType.Ice,
    },
    {
        textureUrl: 'assets/tiles/water.png',
        name: 'Eau',
        description: "Outil Eau: Placer une tuile eau à l'endroit spécifié.",
        type: TileType.Water,
    },
];

@Injectable({
    providedIn: 'root',
})
export class EditorService {
    private readonly httpClient = inject(HttpClient);

    private readonly apiUrl: string = environment.serverUrl;
    private readonly gameMapApiUrl: string = `${this.apiUrl}/game-map`;
    private readonly storedMapKey: string = 'initialMap';

    private gameMap: GameMap;
    private gameMapSubject: BehaviorSubject<GameMap>;
    gameMap$: Observable<GameMap>;

    private terrainTiles: TerrainTile[] = TERRAIN_TILES;
    private objectTiles: ObjectTile[] = [];

    private toolBox: ToolBox;

    private creatingNewMap: boolean = false;

    private mapConfig: MapSizeSetting;

    constructor() {
        this.gameMap = {} as GameMap;
        this.gameMapSubject = new BehaviorSubject<GameMap>(this.gameMap);
        this.gameMap$ = this.gameMapSubject.asObservable();
        this.toolBox = new ToolBox(this.terrainTiles, this.objectTiles, this.gameMap$);
        this.mapConfig = {} as MapSizeSetting;
    }

    initialize(fetchedMap: GameMap): void {
        if (this.isCreatingNewMap()) {
            this.gameMap = {
                id: '',
                name: '',
                description: '',
                isVisible: true,
                startPoints: [],
                flags: [],
                healthSanctuaries: [],
                combatSanctuaries: [],
                ...(fetchedMap as GameMapTemplate),
            };
        } else {
            this.gameMap = fetchedMap;
        }

        this.gameMapSubject = new BehaviorSubject<GameMap>(this.gameMap);
        this.gameMap$ = this.gameMapSubject.asObservable();

        this.mapConfig = MAP_SIZES_INFOS[this.gameMap.mapSize as MapSize];

        this.initializeAvailableTiles();

        this.toolBox = new ToolBox(this.terrainTiles, this.objectTiles, this.gameMap$);

        // Store the initial map for future reinitializations
        sessionStorage.setItem(this.storedMapKey, JSON.stringify(this.gameMap));
    }

    private initializeAvailableTiles(): void {
        this.objectTiles = [];

        this.objectTiles.push({
            textureUrl: 'assets/tiles/start.png',
            name: 'Point de départ',
            description: "Outil Point de départ: Placer un point de départ à l'endroit spécifié, jusqu'à épuisement.",
            maxInstances: this.mapConfig.maxStartPoints,
            tileSize: 1,
            type: ObjectToolType.StartingPoint,
        });
    }

    fetchExistingGameMap(id: string): Observable<GameMap> {
        return this.httpClient.get<GameMap>(`${this.apiUrl}/game-map/${id}`);
    }

    fetchTemplateGameMap(gameType: GameType, mapSize: MapSize): Observable<GameMap> {
        return this.httpClient.get<GameMap>(`${this.apiUrl}/game-map/template`, { params: { gameType, mapSize } });
    }

    handleDrag(point: Coordinate, isRightClickDown: boolean, isLeftClickDown: boolean, isShiftDown: boolean, isDragging: boolean): ToolResult {
        if (isRightClickDown) return this.rightClick(point, isShiftDown);
        else if (isLeftClickDown) return this.leftClick(point, isDragging);

        return ToolResult.UNCHANGED;
    }

    private leftClick(point: Coordinate, isDragging: boolean): ToolResult {
        const result = this.toolBox.placeTile(this.gameMap, point, isDragging);
        if (result === ToolResult.OK) this.updateGameMap(this.gameMap);

        return result;
    }

    private rightClick(point: Coordinate, isShiftDown: boolean): ToolResult {
        const result = this.toolBox.removeTile(this.gameMap, point, isShiftDown);
        if (result === ToolResult.OK) this.updateGameMap(this.gameMap);

        return result;
    }

    isInputValid(): boolean {
        if (this.gameMap.name !== '' && this.gameMap.description !== '') return true;
        else return false;
    }

    sanitizeInput(input: string): string {
        return input.trim();
    }

    updateFields(name: string, description: string): void {
        this.gameMap.name = name;
        this.gameMap.description = description;

        this.updateGameMap(this.gameMap);
    }

    saveMap(name: string, description: string, mapPreviewImage: string): Observable<Message> {
        if (this.creatingNewMap) {
            return this.requestNewMap().pipe(
                switchMap((response: GameMapCreationResponse) => {
                    this.onNewMapCreated(response.id);

                    return this.sendMapPreview(mapPreviewImage);
                }),
                catchError((err) => {
                    return throwError(() => err);
                }),
            );
        } else {
            return this.sendMapUpdate().pipe(
                switchMap(() => {
                    return this.sendMapPreview(mapPreviewImage);
                }),
                catchError((err) => {
                    return throwError(() => err);
                }),
            );
        }
    }

    private requestNewMap(): Observable<GameMapCreationResponse> {
        const creationCall: GameMapCreationCall = {
            ...this.gameMap,
        };

        return this.httpClient.post<GameMapCreationResponse>(`${this.gameMapApiUrl}/`, creationCall);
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
            startPoints: this.gameMap.startPoints,
            flags: this.gameMap.flags,
            healthSanctuaries: this.gameMap.healthSanctuaries,
            combatSanctuaries: this.gameMap.combatSanctuaries,
        };

        return this.httpClient.put<Message>(`${this.gameMapApiUrl}/${this.gameMap.id}/`, updateCall);
    }

    private sendMapPreview(previewImage: string): Observable<Message> {
        return this.httpClient.put<Message>(`${this.gameMapApiUrl}/${this.gameMap.id}/preview`, { previewImage });
    }

    reinitializeMap(): [string, string] {
        const initialMap: string | null = sessionStorage.getItem(this.storedMapKey);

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
}
