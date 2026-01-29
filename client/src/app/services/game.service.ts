import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { GameMap, GameMapInfo } from '@common/interface/game-map.interface';
import { Observable } from 'rxjs';

@Injectable({
    providedIn: 'root',
})
export class GameService {
    private readonly apiUrl = 'http://localhost:3000/api/game-map';

    constructor(private http: HttpClient) {}

    createGame(gameData: {
        gameType: string;
        mapSize: string;
        name: string;
        description: string;
        isVisible: boolean;
    }): Observable<{ id: string }> {
        return this.http.post<{ id: string }>(this.apiUrl, gameData);
    }

    getAllGames(): Observable<GameMapInfo[]> {
        return this.http.get<GameMapInfo[]>(this.apiUrl);
    }

    getMapPreview(id: string): Observable<GameMap> {
        return this.http.get<GameMap>(`${this.apiUrl}/${id}/preview`);
    }

    getGameMap(id: string): Observable<GameMap> {
        return this.http.get<GameMap>(`${this.apiUrl}/${id}`);
    }

    deleteGame(id: string): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/${id}`);
    }

    updateVisibility(id: string, isVisible: boolean): Observable<void> {
        return this.http.put<void>(`${this.apiUrl}/${id}`, {
            id,
            isVisible,
        });
    }
}
