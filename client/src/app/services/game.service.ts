import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { GameMap, GameMapInfo } from '@common/interface/game-map.interface';
import { Observable } from 'rxjs';
import { environment } from 'src/environments/environment';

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
        return this.http.put<void>(`${this.apiUrl}/${id}`, {
            id,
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
                error: (err) => {
                    console.error(`Il y a eu une erreur lors du chargement de l'aperçu pour le jeu ${game.id}:`, err);
                }
            });
        }
    }
}
