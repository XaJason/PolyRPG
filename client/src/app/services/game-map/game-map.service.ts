import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { SocketService } from '@app/services/socket/socket.service';
import { SocketEvents } from '@common/enum/socket-events.enum';
import {
    GameMap,
    GameMapCreationCall,
    GameMapCreationResponse,
    GameMapInfo,
    GameMapPreviewResponse,
    GameMapUpdateCall,
} from '@common/interface/game-map.interface';
import { Message } from '@common/interface/message.interface';
import { environment } from '@env/environment';
import { Observable, Subject } from 'rxjs';

/* AI IMAGE DECLARATION */
/* The transparent PNG fallback for background/preview was made with the help of Claude */
/** 1x1 transparent PNG – used when preview fails so template never gets undefined. */
const FALLBACK_PREVIEW = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

@Injectable({
    providedIn: 'root',
})
export class GameMapService {
    private readonly http = inject(HttpClient);
    private readonly socketService = inject(SocketService);

    private readonly apiUrl = `${environment.serverUrl}/game-map`;

    readonly gameMapUpdated$ = new Subject<void>();

    constructor() {
        this.socketService.joinOnConnect(SocketEvents.JoinGameMapRoom);
        this.socketService.subscribe(SocketEvents.GameMapUpdated, this.gameMapUpdated$);
    }

    getAllGameMaps(): Observable<GameMapInfo[]> {
        return this.http.get<GameMapInfo[]>(this.apiUrl);
    }

    getGameMapPreview(id: string): Observable<GameMapPreviewResponse> {
        return this.http.get<GameMapPreviewResponse>(`${this.apiUrl}/${id}/preview`);
    }

    updateGameMapPreview(id: string, previewImage: string): Observable<Message> {
        return this.http.put<Message>(`${this.apiUrl}/${id}/preview`, { previewImage });
    }

    getTemplateGameMap(gameType: string, mapSize: string): Observable<GameMap> {
        return this.http.get<GameMap>(`${this.apiUrl}/template`, {
            params: { gameType, mapSize },
        });
    }

    getGameMap(id: string): Observable<GameMap> {
        return this.http.get<GameMap>(`${this.apiUrl}/${id}`);
    }

    createGameMap(creationCall: GameMapCreationCall): Observable<GameMapCreationResponse> {
        return this.http.post<GameMapCreationResponse>(this.apiUrl, creationCall);
    }

    updateGameMap(id: string, updateCall: GameMapUpdateCall): Observable<Message> {
        return this.http.put<Message>(`${this.apiUrl}/${id}`, updateCall);
    }

    deleteGameMap(id: string): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/${id}`);
    }

    updateVisibility(id: string, isVisible: boolean): Observable<void> {
        return this.http.patch<void>(`${this.apiUrl}/${id}/visibility`, {
            isVisible,
        });
    }

    fetchImages(selectedGames: GameMapInfo[], gamePreviews: Map<string, string>): void {
        const selectedIds = new Set(selectedGames.map((game) => game.id));

        Array.from(gamePreviews.keys())
            .filter((gameId) => !selectedIds.has(gameId))
            .forEach((gameId) => gamePreviews.delete(gameId));

        selectedGames.forEach((game) => {
            this.getGameMapPreview(game.id).subscribe({
                next: (imageData) => {
                    gamePreviews.set(game.id, imageData.previewImage || FALLBACK_PREVIEW);
                },
                error: () => {
                    gamePreviews.set(game.id, FALLBACK_PREVIEW);
                },
            });
        });
    }
}
