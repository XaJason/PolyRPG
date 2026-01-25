import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { ToolBox } from '@app/classes/editor/tools/toolbox';
import { GameMap } from '@common/interface/game-map.interface';
import { Subject } from 'rxjs';
import { environment } from 'src/environments/environment';

@Injectable({
    providedIn: 'root',
})
export class EditorService {
    private readonly baseUrl: string = environment.serverUrl;

    private gameMap: GameMap;
    private gameMapSubject: Subject<GameMap>;

    private toolBox: ToolBox = new ToolBox();

    constructor(private readonly http: HttpClient) {
        // Temporary
        this.toolBox.setActiveTerrainTool(0);
    }

    fetchLevel(id: string): void {
        if (id === '') return;

        // Request level and constraints
        // this.http.get<GameMap>(`${this.baseUrl}/levels/${id}`).subscribe((map) => this.onLevelLoaded(map));

        const testDate: Date = new Date();

        const testMap: GameMap = {
            id: '234234',
            name: 'Test Level',
            description: 'A test level',
            mapSize: '10x10',
            gameType: 'CTF',
            visibility: true,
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
            startPoints: [{ x: 0, y: 0 }],
            flags: [{ x: 1, y: 1 }],
            lastModified: testDate,
        };

        this.onLevelLoaded(testMap);
    }

    onLevelLoaded(map: GameMap): void {
        this.gameMap = map;
        this.gameMapSubject.next(this.gameMap);

        // Store the initial level for future reinitializations
        sessionStorage.setItem('loadedMap', JSON.stringify(map));
    }

    saveLevel(): void {
        // Send over GameMap object to server, show toast whether the server responds with saved successfully or if validation failed
    }

    reinitializeLevel(): void {
        const initialMap: string | null = sessionStorage.getItem('loadedMap');

        if (initialMap) {
            this.gameMap = JSON.parse(initialMap) as GameMap;
            this.gameMapSubject.next(this.gameMap);
        }
    }
}
