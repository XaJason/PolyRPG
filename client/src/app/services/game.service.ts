import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { GameMap, GameMapInfo } from '@common/interface/game-map.interface';
import { environment } from '@env/environment';
import { Observable } from 'rxjs';

/* AI IMAGE DECLARATION */
/* The transparent PNG fallback for background/preview was made with the help of Claude */
/** 1x1 transparent PNG – used when preview fails so template never gets undefined. */
const FALLBACK_PREVIEW = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

@Injectable({
    providedIn: 'root',
})
export class GameService {
    private readonly apiUrl = `${environment.serverUrl}/game-map`;

    constructor(private http: HttpClient) {}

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
        return this.http.patch<void>(`${this.apiUrl}/${id}/visibility`, {
            isVisible,
        });
    }

    fetchImages(selectedGames: GameMapInfo[], gamePreviews: Map<string, string>): void {
        for (const game of selectedGames) {
            this.getMapPreview(game.id).subscribe({
                next: (imageData) => {
                    if (imageData.previewImage) {
                        gamePreviews.set(game.id, imageData.previewImage);
                    }
                },
                error: () => {
                    gamePreviews.set(game.id, FALLBACK_PREVIEW);
                },
            });
        }
    }
}
