import { HttpClient } from '@angular/common/http';
import { Injectable, Signal } from '@angular/core';
import { ToolResult } from '@app/classes/editor/tools/tool';
import { ToolBox } from '@app/classes/editor/tools/toolbox';
import { ObjectToolType } from '@app/enums/editor/tools/object-tool-type';
import { ObjectTile, TerrainTile } from '@app/interfaces/core/tiles';
import { EditorPageData } from '@app/interfaces/editor/editor-page-data.interface';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { TileType } from '@common/enum/tile-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap, GameMapCreationCall } from '@common/interface/game-map.interface';
import { Message } from '@common/interface/message.interface';
import { Settings } from '@common/interface/settings.interface';
import { BehaviorSubject, Observable, Observer } from 'rxjs';
import { environment } from 'src/environments/environment';

const TERRAIN_TILES: TerrainTile[] = [
    {
        textureUrl: 'assets/grass.png',
        name: 'Outil gazon',
        description: "Placer une tuile gazon à l'endroit spécifié.",
        type: TileType.GROUND,
    },
    {
        textureUrl: 'assets/brick.png',
        name: 'Outil mur',
        description: "Placer une tuile mur à l'endroit spécifié.",
        type: TileType.WALL,
    },
    {
        textureUrl: 'assets/ice.png',
        name: 'Outil glace',
        description: "Placer une tuile glace à l'endroit spécifié.",
        type: TileType.ICE,
    },
    {
        textureUrl: 'assets/water.png',
        name: 'Outil eau',
        description: "Placer une tuile eau à l'endroit spécifié.",
        type: TileType.WATER,
    },
    {
        textureUrl: 'assets/closed_door.png',
        alternateTextureUrl: 'assets/open_door.png',
        name: 'Outil gazon',
        description: "Placer une tuile gazon à l'endroit spécifié.",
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

    // TODO: Eventually replace to a signal, as that would likely be more elegant
    private gameMap: GameMap;
    private gameMapSubject: BehaviorSubject<GameMap>;
    gameMap$: Observable<GameMap>;

    private settings: Settings;

    private terrainTiles: TerrainTile[] = TERRAIN_TILES;
    private objectTiles: ObjectTile[] = [];

    private toolBox: ToolBox;

    private creatingNewLevel: boolean = false;

    constructor(private readonly http: HttpClient) {}

    fetchExistingGameMap(id: string): Observable<GameMap> {
        // return this.http.get<GameMap>(`${this.baseUrl}/game-map/${id}/`);

        // TODO: Temporary
        const testDate: Date = new Date();
        const testMap = {
            id,
            name: 'Test Level',
            description: 'A test level',
            mapSize: '10x10',
            gameType: 'classic',
            visibility: true,
            tiles: [
                [0, 1, 0, 0, 0, 0, 0, 0, 1, 0],
                [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
                [0, 0, 0, 0, 2, 0, 0, 0, 0, 0],
                [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
                [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
                [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
                [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
                [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
                [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
                [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            ],
            startPoints: [{ x: 0, y: 0 }],
            flags: [],
            healthSanctuaries: [],
            combatSanctuaries: [],
            lastModified: testDate,
        };

        return new Observable<GameMap>((observer: Observer<GameMap>) => {
            observer.next(testMap);
            observer.complete();
        });
    }

    fetchTemplateGameMap(gameType: GameType, mapSize: MapSize): Observable<GameMap> {
        // return this.http.get<GameMap>(`${this.baseUrl}/game-map/template?gameType=${gameType}&mapSize=${mapSize}/`);

        // TODO: Temporary
        const testDate: Date = new Date();
        const testMap: GameMap = {
            id: '',
            name: '',
            description: '',
            mapSize: '10x10',
            gameType: 'classic',
            visibility: false,
            tiles: [
                [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
                [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
                [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
                [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
                [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
                [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
                [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
                [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
                [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
                [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
            ],
            startPoints: [],
            flags: [],
            healthSanctuaries: [],
            combatSanctuaries: [],
            lastModified: testDate,
        };

        return new Observable<GameMap>((observer: Observer<GameMap>) => {
            if (gameType === GameType.CLASSIC && mapSize === MapSize.Size10x10) observer.next(testMap);
            else observer.error('Standalone stub only supports creating new 10x10 classic levels.');
            observer.complete();
        });
    }

    fetchSettings(): Observable<Settings> {
        // return this.http.get<Settings>(`${this.baseUrl}/settings/`);

        // TODO: Temporary
        const testSettings: Settings = { mapSize: {}, preview: { size: 256, type: 'image/jpeg', quality: 0.7 } };
        testSettings.mapSize['10x10'] = {
            name: '10 x 10',
            size: 10,
            maxSpawns: 2,
            maxSanctuaries: 2,
        };

        return new Observable<Settings>((observer: Observer<Settings>) => {
            observer.next(testSettings);
            observer.complete();
        });
    }

    setCreatingNewLevel(state: boolean): void {
        this.creatingNewLevel = state;
    }

    isCreatingNewLevel(): boolean {
        return this.creatingNewLevel;
    }

    initialize(data: EditorPageData): void {
        this.gameMap = data.gameMap;
        this.gameMapSubject = new BehaviorSubject<GameMap>(this.gameMap);
        this.gameMap$ = this.gameMapSubject.asObservable();

        this.settings = data.settings;

        this.initializeValidTiles();

        this.toolBox = new ToolBox(this.terrainTiles, this.objectTiles, this.gameMap$);

        // Store the initial level for future reinitializations
        sessionStorage.setItem(this.storedMapKey, JSON.stringify(this.gameMap));
    }

    private initializeValidTiles(): void {
        this.objectTiles.push(
            {
                textureUrl: 'assets/start.png',
                name: 'Outil point de départ',
                description: "Placer un point de départ à l'endroit spécifié, jusqu'à épuisement.",
                maxInstances: this.settings.mapSize[this.gameMap.mapSize].maxSpawns,
                tileSize: 1,
                type: ObjectToolType.StartingPoint,
            },
            {
                textureUrl: 'assets/health_sanctuary.png',
                name: 'Outil sanctuaire de santé',
                description: "Placer un point de départ à l'endroit spécifié, jusqu'à épuisement.",
                maxInstances: this.settings.mapSize[this.gameMap.mapSize].maxSanctuaries,
                tileSize: 2,
                type: ObjectToolType.HealthSanctuary,
            },
            {
                textureUrl: 'assets/combat_sanctuary.png',
                name: 'Outil sanctuaire de combat',
                description: "Placer un point de départ à l'endroit spécifié, jusqu'à épuisement.",
                maxInstances: this.settings.mapSize[this.gameMap.mapSize].maxSanctuaries,
                tileSize: 2,
                type: ObjectToolType.CombatSanctuary,
            },
        );

        if (this.gameMap.gameType === GameType.CTF) {
            this.objectTiles.push({
                textureUrl: 'assets/flag.png',
                name: 'Outil drapeau',
                description: "Placer un drapeau à l'endroit spécifié.",
                maxInstances: 1,
                tileSize: 1,
                type: ObjectToolType.Flag,
            });
        }
    }

    getTerrainTiles(): TerrainTile[] {
        return this.terrainTiles;
    }

    setActiveTerrainTool(index: number): void {
        this.toolBox.setActiveTerrainTool(index);
    }

    getTerrainToolActive(index: number): Signal<boolean> | undefined {
        return this.toolBox.getTerrainTools().at(index)?.isActive();
    }

    getObjectTiles(): ObjectTile[] {
        return this.objectTiles;
    }

    setActiveObjectTool(index: number): void {
        this.toolBox.setActiveObjectTool(index);
    }

    getObjectToolActive(index: number): Signal<boolean> | undefined {
        return this.toolBox.getObjectTools().at(index)?.isActive();
    }

    getObjectToolRemainingCount(index: number): Signal<number> | undefined {
        return this.toolBox.getObjectTools().at(index)?.remainingObjectsCount;
    }

    getGameMap$(): Observable<GameMap> {
        return this.gameMapSubject.asObservable();
    }

    getGameMap(): GameMap {
        return this.gameMap;
    }

    getSettings(): Settings {
        return this.settings;
    }

    updateGameMap(map: GameMap): void {
        this.gameMap = map;
        this.gameMapSubject.next(this.gameMap);
    }

    selectTerrainTool(index: number) {
        this.toolBox.setActiveTerrainTool(index);
    }

    selectObjectTool(index: number) {
        this.toolBox.setActiveObjectTool(index);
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

    sendMap(): Observable<Message> {
        if (this.creatingNewLevel) {
            const creationCall: GameMapCreationCall = {
                name: this.gameMap.name,
                description: this.gameMap.description,
                gameType: this.gameMap.gameType,
                mapSize: this.gameMap.mapSize,
            };

            return this.http.put<GameMapCreationResponse>(`${this.baseUrl}/game-map/`, creationCall).pipe(
                switchMap((response: GameMapCreationResponse) => {
                    this.gameMap.id = response.id;
                    this.setCreatingNewLevel(false);
                    return this.http.put<Message>(`${this.baseUrl}/game-map/${response.id}/`, this.gameMap);
                }),
            );
        } else {
            return this.http.put<Message>(`${this.baseUrl}/game-map/${this.gameMap.id}/`, this.gameMap);
        }
    }

    sendPreview(previewImage: string): Observable<Message> {
        return this.http.put<Message>(`${this.baseUrl}/game-map/preview/${this.gameMap.id}/`, previewImage);
    }

    saveLevel(name: string, description: string, previewImage: string): Observable<[Message, Message]> {
        const namedMap = this.gameMap;
        namedMap.name = name;
        namedMap.description = description;

        this.updateGameMap(namedMap);

        return forkJoin([this.sendMap(), this.sendPreview(previewImage)]);
    }

    reinitializeLevel(): [string, string] {
        const initialMap: string | null = sessionStorage.getItem(this.storedMapKey);

        if (initialMap) {
            this.updateGameMap(JSON.parse(initialMap) as GameMap);
        }

        return [this.gameMap.name, this.gameMap.description];
    }
}
