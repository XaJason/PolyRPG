import { HttpClient } from '@angular/common/http';
import { Injectable, Signal } from '@angular/core';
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
import { BehaviorSubject, catchError, Observable, switchMap, throwError } from 'rxjs';
import { environment } from 'src/environments/environment';

const TERRAIN_TILES: TerrainTile[] = [
    {
        textureUrl: 'assets/tiles/grass.png',
        name: 'Gazon',
        description: "Outil Gazon: Placer une tuile gazon à l'endroit spécifié.",
        type: TileType.GROUND,
    },
    {
        textureUrl: 'assets/tiles/brick.png',
        name: 'Mur',
        description: "Outil Mur: Placer une tuile mur à l'endroit spécifié.",
        type: TileType.WALL,
    },
    {
        textureUrl: 'assets/tiles/ice.png',
        name: 'Glace',
        description: "Outil Glace: Placer une tuile glace à l'endroit spécifié.",
        type: TileType.ICE,
    },
    {
        textureUrl: 'assets/tiles/water.png',
        name: 'Eau',
        description: "Outil Eau: Placer une tuile eau à l'endroit spécifié.",
        type: TileType.WATER,
    },
    {
        textureUrl: 'assets/tiles/closed_door.png',
        alternateTextureUrl: 'assets/tiles/open_door.png',
        name: 'Porte',
        description: "Outil Porte: Placer une tuile porte à l'endroit spécifié.",
        type: TileType.DOOR,
        alternateType: TileType.DOOR_OPEN,
    },
];

@Injectable({
    providedIn: 'root',
})
export class EditorService {
    private readonly baseUrl: string = environment.serverUrl;
    private readonly storedMapKey: string = 'initialMap';

    private gameMap: GameMap;
    private gameMapSubject: BehaviorSubject<GameMap>;
    gameMap$: Observable<GameMap>;

    private terrainTiles: TerrainTile[] = TERRAIN_TILES;
    private objectTiles: ObjectTile[] = [];

    private toolBox: ToolBox;

    private creatingNewLevel: boolean = false;

    private mapConfig: MapSizeSetting;

    constructor(private readonly http: HttpClient) {}

    fetchExistingGameMap(id: string): Observable<GameMap> {
        return this.http.get<GameMap>(`${this.baseUrl}/game-map/${id}`);
    }

    fetchTemplateGameMap(gameType: GameType, mapSize: MapSize): Observable<GameMap> {
        return this.http.get<GameMap>(`${this.baseUrl}/game-map/template`, { params: { gameType, mapSize } });
    }

    setCreatingNewLevel(state: boolean): void {
        this.creatingNewLevel = state;
    }

    isCreatingNewLevel(): boolean {
        return this.creatingNewLevel;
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

        this.objectTiles.push(
            {
                textureUrl: 'assets/tiles/start.png',
                name: 'Point de départ',
                description: "Outil Point de départ: Placer un point de départ à l'endroit spécifié, jusqu'à épuisement.",
                maxInstances: this.mapConfig.maxStartPoints,
                tileSize: 1,
                type: ObjectToolType.StartingPoint,
            },
            {
                textureUrl: 'assets/tiles/health_sanctuary.png',
                name: 'Sanctuaire de santé',
                description: "Outil Sanctuaire de santé: Placer un sanctuaire de santé à l'endroit spécifié, jusqu'à épuisement.",
                maxInstances: this.mapConfig.maxSanctuaries,
                tileSize: 2,
                type: ObjectToolType.HealthSanctuary,
            },
            {
                textureUrl: 'assets/tiles/combat_sanctuary.png',
                name: 'Sanctuaire de combat',
                description: "Outil Sanctuaire de combat: Placer un sanctuaire de combat à l'endroit spécifié, jusqu'à épuisement.",
                maxInstances: this.mapConfig.maxSanctuaries,
                tileSize: 2,
                type: ObjectToolType.CombatSanctuary,
            },
        );

        if (this.gameMap.gameType === GameType.CTF) {
            this.objectTiles.push({
                textureUrl: 'assets/tiles/flag.png',
                name: 'Drapeau',
                description: "Outil Drapeau: Placer un drapeau à l'endroit spécifié.",
                maxInstances: 1,
                tileSize: 1,
                type: ObjectToolType.Flag,
            });
        }
    }

    getTerrainTiles(): TerrainTile[] {
        return this.terrainTiles;
    }

    setActiveTerrainTool(tileType: TileType): void {
        this.toolBox.setActiveTerrainTool(tileType);
    }

    getTerrainToolActive(tileType: TileType): Signal<boolean> | undefined {
        return this.toolBox.getTerrainToolActive(tileType);
    }

    getObjectTiles(): ObjectTile[] {
        return this.objectTiles;
    }

    setActiveObjectTool(objectType: ObjectToolType): void {
        this.toolBox.setActiveObjectTool(objectType);
    }

    getObjectToolActive(objectType: ObjectToolType): Signal<boolean> | undefined {
        return this.toolBox.getObjectToolActive(objectType);
    }

    getObjectToolRemainingCount(objectType: ObjectToolType): Signal<number> | undefined {
        return this.toolBox.getObjectToolRemainingCount(objectType);
    }

    getGameMap$(): Observable<GameMap> {
        return this.gameMapSubject.asObservable();
    }

    getGameMap(): GameMap {
        return this.gameMap;
    }

    getMapConfig(): MapSizeSetting {
        return this.mapConfig;
    }

    updateGameMap(map: GameMap): void {
        this.gameMap = map;
        this.gameMapSubject.next(this.gameMap);
    }

    selectTerrainTool(tileType: TileType) {
        this.toolBox.setActiveTerrainTool(tileType);
    }

    selectObjectTool(objectType: ObjectToolType) {
        this.toolBox.setActiveObjectTool(objectType);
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

    private updateMap(): Observable<Message> {
        const updateCall: GameMapUpdateCall = {
            id: this.gameMap.id,
            name: this.gameMap.name,
            description: this.gameMap.description,
            isVisible: this.gameMap.isVisible,
            tiles: this.gameMap.tiles,
            startPoints: this.gameMap.startPoints,
            flags: this.gameMap.flags,
            healthSanctuaries: this.gameMap.healthSanctuaries,
            combatSanctuaries: this.gameMap.combatSanctuaries,
        };

        return this.http.put<Message>(`${this.baseUrl}/game-map/${this.gameMap.id}/`, updateCall);
    }

    private createMap(): Observable<GameMapCreationResponse> {
        const creationCall: GameMapCreationCall = {
            ...this.gameMap,
        };

        return this.http.post<GameMapCreationResponse>(`${this.baseUrl}/game-map/`, creationCall);
    }

    sendPreview(previewImage: string): Observable<Message> {
        return this.http.put<Message>(`${this.baseUrl}/game-map/${this.gameMap.id}/preview`, { previewImage });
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
