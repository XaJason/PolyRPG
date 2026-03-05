import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { CreateGameRequest, GameInfo } from '@common/interface/game.interface';
import { PlayerInfo } from '@common/interface/player.interface';
import { environment } from '@env/environment';
import { Observable } from 'rxjs';

@Injectable({
    providedIn: 'root',
})
export class GameService {
    private http = inject(HttpClient);

    private readonly apiUrl = `${environment.serverUrl}/game`;

    getAllGames(): Observable<GameInfo[]> {
        return this.http.get<GameInfo[]>(this.apiUrl);
    }

    getGameById(gameId: string): Observable<GameInfo> {
        return this.http.get<GameInfo>(`${this.apiUrl}/${gameId}`);
    }

    createGame(playerInfo: PlayerInfo, gameMapId: string): Observable<string> {
        const body: CreateGameRequest = {
            playerInfo,
            gameMapId,
        };
        return this.http.post(this.apiUrl, body, { responseType: 'text' });
    }

    deleteGame(gameId: string): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/${gameId}`);
    }

    addPlayerToGame(gameId: string, playerInfo: PlayerInfo): Observable<void> {
        return this.http.post<void>(`${this.apiUrl}/${gameId}/player`, playerInfo);
    }
}
