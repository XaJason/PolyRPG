import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { ToolResult } from '@app/classes/editor/tools/tool';
import { ToolBox } from '@app/classes/editor/tools/toolbox';
import { ObjectToolType } from '@app/enums/editor/tools/object-tool-type';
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
    private readonly apiUrl: string = environment.serverUrl;
    private readonly storedMapKey: string = 'initialMap';

    private gameMap: GameMap;
    private gameMapSubject: BehaviorSubject<GameMap>;
    gameMap$: Observable<GameMap>;

    private terrainTiles: TerrainTile[] = TERRAIN_TILES;
    private objectTiles: ObjectTile[] = [];

    private toolBox: ToolBox;

    private creatingNewLevel: boolean = false;

    private mapConfig: MapSizeSetting;

    constructor(private readonly http: HttpClient) {
        this.gameMap = {} as GameMap;
        this.gameMapSubject = new BehaviorSubject<GameMap>(this.gameMap);
        this.gameMap$ = this.gameMapSubject.asObservable();
        this.toolBox = new ToolBox(this.terrainTiles, this.objectTiles, this.gameMap$);
        this.mapConfig = {} as MapSizeSetting;
    }

    initialize(fetchedMap: GameMap): void {
        if (this.isCreatingNewLevel()) {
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

        this.initializeValidTiles();

        this.toolBox = new ToolBox(this.terrainTiles, this.objectTiles, this.gameMap$);

        // Store the initial level for future reinitializations
        sessionStorage.setItem(this.storedMapKey, JSON.stringify(this.gameMap));
    }

    private initializeValidTiles(): void {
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
        return this.http.get<GameMap>(`${this.apiUrl}/game-map/${id}`);
    }

    fetchTemplateGameMap(gameType: GameType, mapSize: MapSize): Observable<GameMap> {
        return this.http.get<GameMap>(`${this.apiUrl}/game-map/template`, { params: { gameType, mapSize } });
    }

    setCreatingNewLevel(state: boolean): void {
        this.creatingNewLevel = state;
    }

    isCreatingNewLevel(): boolean {
        return this.creatingNewLevel;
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

    private updateGameMap(map: GameMap): void {
        this.gameMap = map;
        this.gameMapSubject.next(this.gameMap);
    }

    private leftClick(point: Coordinate, fromDrag: boolean) {
        const result = this.toolBox.placeTile(this.gameMap, point, fromDrag);
        if (result === ToolResult.OK) this.updateGameMap(this.gameMap);
    }

    private rightClick(point: Coordinate, isShiftDown: boolean) {
        const result = this.toolBox.removeTile(this.gameMap, point, isShiftDown);
        if (result === ToolResult.OK) this.updateGameMap(this.gameMap);
    }

    handleDrag(point: Coordinate, isRightClickDown: boolean, isLeftClickDown: boolean, isShiftDown: boolean, isDragging: boolean) {
        if (isRightClickDown) this.rightClick(point, isShiftDown);
        else if (isLeftClickDown) this.leftClick(point, isDragging);
    }

    isInputValid(): boolean {
        if (this.gameMap.name !== '' && this.gameMap.description !== '') return true;
        else return false;
    }

    updateFields(name: string, description: string): void {
        this.gameMap.name = name;
        this.gameMap.description = description;

        this.updateGameMap(this.gameMap);
    }

    sanitizeInput(input: string): string {
        return input.trim();
    }

    // TODO: Move to other service

    private updateMap(): Observable<Message> {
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

        return this.http.put<Message>(`${this.apiUrl}/game-map/${this.gameMap.id}/`, updateCall);
    }

    private createMap(): Observable<GameMapCreationResponse> {
        const creationCall: GameMapCreationCall = {
            ...this.gameMap,
        };

        return this.http.post<GameMapCreationResponse>(`${this.apiUrl}/game-map/`, creationCall);
    }

    private sendPreview(previewImage: string): Observable<Message> {
        return this.http.put<Message>(`${this.apiUrl}/game-map/${this.gameMap.id}/preview`, { previewImage });
    }

    saveLevel(name: string, description: string, previewImage: string): Observable<Message> {
        if (this.creatingNewLevel) {
            return this.createMap().pipe(
                switchMap((response: GameMapCreationResponse) => {
                    this.gameMap.id = response.id;
                    this.updateGameMap(this.gameMap);

                    this.setCreatingNewLevel(false);

                    return this.sendPreview(previewImage);
                }),
                catchError((err) => {
                    return throwError(() => err);
                }),
            );
        } else {
            return this.updateMap().pipe(
                switchMap(() => {
                    return this.sendPreview(previewImage);
                }),
                catchError((err) => {
                    return throwError(() => err);
                }),
            );
        }
    }

    reinitializeLevel(): [string, string] {
        const initialMap: string | null = sessionStorage.getItem(this.storedMapKey);

        if (initialMap) {
            this.updateGameMap(JSON.parse(initialMap) as GameMap);
        }

        return [this.gameMap.name, this.gameMap.description];
    }
}
