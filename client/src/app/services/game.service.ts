import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { GameInfo } from '@common/interface/game.interface';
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
}
