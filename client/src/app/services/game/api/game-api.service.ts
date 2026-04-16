import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { SocketService } from '@app/services/socket/socket.service';
import { SOCKET_ID_HEADER } from '@common/common.constants';
import { CreateGameResponse } from '@common/interface/create-game-response.interface';
import { AddVirtualPlayerRequest, CreateGameRequest, GameInfo } from '@common/interface/game.interface';
import { Player, PlayerInfo } from '@common/interface/player.interface';
import { environment } from '@env/environment';
import { Observable } from 'rxjs';

@Injectable({
    providedIn: 'root',
})
export class GameApiService {
    private readonly http = inject(HttpClient);
    private readonly socketService = inject(SocketService);
    private readonly apiUrl = `${environment.serverUrl}/game`;

    getGameById(gameId: string): Observable<GameInfo> {
        return this.http.get<GameInfo>(`${this.apiUrl}/${gameId}`);
    }

    createGame(playerInfo: PlayerInfo, gameMapId: string): Observable<CreateGameResponse> {
        const body: CreateGameRequest = {
            playerInfo,
            gameMapId,
        };
        return this.http.post<CreateGameResponse>(this.apiUrl, body);
    }

    deleteGame(gameId: string): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/${gameId}`);
    }

    addPlayerToGame(gameId: string, playerInfo: PlayerInfo): Observable<Player> {
        const url = `${this.apiUrl}/${gameId}/player`;
        return this.http.post<Player>(url, playerInfo);
    }

    addVirtualPlayerToGame(gameId: string, payload: AddVirtualPlayerRequest): Observable<Player> {
        const headers = new HttpHeaders().set(SOCKET_ID_HEADER, this.socketService.getSocketId());
        return this.http.post<Player>(`${this.apiUrl}/${gameId}/virtual-player`, payload, {
            headers,
        });
    }

    removePlayerFromGame(gameId: string, playerId: string): Observable<void> {
        const headers = new HttpHeaders().set(SOCKET_ID_HEADER, this.socketService.getSocketId());
        return this.http.delete<void>(`${this.apiUrl}/${gameId}/player/${playerId}`, {
            headers,
        });
    }
}
