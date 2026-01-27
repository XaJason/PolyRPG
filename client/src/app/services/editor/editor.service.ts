import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { ToolResult } from '@app/classes/editor/tools/tool';
import { ToolBox } from '@app/classes/editor/tools/toolbox';
import { EditorPageData } from '@app/interfaces/editor/editor-page-data.interface';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap } from '@common/interface/game-map.interface';
import { Message } from '@common/interface/message.interface';
import { Settings } from '@common/interface/settings.interface';
import { BehaviorSubject, forkJoin, Observable, Observer } from 'rxjs';
import { environment } from 'src/environments/environment';

@Injectable({
    providedIn: 'root',
})
export class EditorService {
    private readonly baseUrl: string = environment.serverUrl;
    private readonly storedMapKey: string = 'initialMap';

    private gameMap: GameMap;
    private gameMapSubject: BehaviorSubject<GameMap>;

    private settings: Settings;

    private toolBox: ToolBox;

    constructor(private readonly http: HttpClient) {}

    fetchGameMap(id: string): Observable<GameMap> {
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
            lastModified: testDate,
        };

        return new Observable<GameMap>((observer: Observer<GameMap>) => {
            observer.next(testMap);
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

    initialize(data: EditorPageData): void {
        this.gameMap = data.gameMap;
        this.gameMapSubject = new BehaviorSubject<GameMap>(this.gameMap);

        this.settings = data.settings;

        this.toolBox = new ToolBox(this.settings, this.gameMap, this.getGameMap$());

        // Store the initial level for future reinitializations
        sessionStorage.setItem(this.storedMapKey, JSON.stringify(this.gameMap));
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

    leftClick(point: Coordinate, fromDrag: boolean) {
        const [updatedMap, result] = this.toolBox.placeTile(this.gameMap, point, fromDrag);
        if (result === ToolResult.OK) this.updateGameMap(updatedMap);
    }

    rightClick(point: Coordinate, isShiftDown: boolean) {
        const [updatedMap, result] = this.toolBox.removeTile(this.gameMap, point, isShiftDown);
        if (result === ToolResult.OK) this.updateGameMap(updatedMap);
    }

    sendMap(): Observable<Message> {
        return this.http.put<Message>(`${this.baseUrl}/game-map/${this.gameMap.id}/`, this.gameMap);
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
