import { HttpClient } from '@angular/common/http';
import { DestroyRef, Injectable, inject } from '@angular/core';
import { FALLBACK_PREVIEW_IMAGE } from '@app/constants/app.constants';
import { Message } from '@app/interfaces/message.interface';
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
import { environment } from '@env/environment';
import { Observable, Subject } from 'rxjs';

@Injectable({
    providedIn: 'root',
})
export class GameMapService {
    private readonly http = inject(HttpClient);
    private readonly socketService = inject(SocketService);
    private readonly destroyRef = inject(DestroyRef);

    private readonly apiUrl = `${environment.serverUrl}/game-map`;

    public readonly gameMapUpdated$ = new Subject<void>();

    public constructor() {
        this.socketService.joinOnConnect(SocketEvents.JoinGameMapRoom, undefined, this.destroyRef);
        this.socketService.bindToSubject(SocketEvents.GameMapUpdated, this.gameMapUpdated$);
        this.destroyRef.onDestroy(() => {
            this.socketService.unSubscribe(SocketEvents.GameMapUpdated);
        });
    }

    public getAllGameMaps(): Observable<GameMapInfo[]> {
        return this.http.get<GameMapInfo[]>(this.apiUrl);
    }

    public getGameMapPreview(id: string): Observable<GameMapPreviewResponse> {
        return this.http.get<GameMapPreviewResponse>(`${this.apiUrl}/${id}/preview`);
    }

    public updateGameMapPreview(id: string, previewImage: string): Observable<Message> {
        return this.http.put<Message>(`${this.apiUrl}/${id}/preview`, { previewImage });
    }

    public getTemplateGameMap(gameType: string, mapSize: string): Observable<GameMap> {
        return this.http.get<GameMap>(`${this.apiUrl}/template`, {
            params: { gameType, mapSize },
        });
    }

    public getGameMap(id: string): Observable<GameMap> {
        return this.http.get<GameMap>(`${this.apiUrl}/${id}`);
    }

    public createGameMap(creationCall: GameMapCreationCall): Observable<GameMapCreationResponse> {
        return this.http.post<GameMapCreationResponse>(this.apiUrl, creationCall);
    }

    public updateGameMap(id: string, updateCall: GameMapUpdateCall): Observable<Message> {
        return this.http.put<Message>(`${this.apiUrl}/${id}`, updateCall);
    }

    public deleteGameMap(id: string): Observable<void> {
        return this.http.delete<void>(`${this.apiUrl}/${id}`);
    }

    public updateVisibility(id: string, isVisible: boolean): Observable<void> {
        return this.http.patch<void>(`${this.apiUrl}/${id}/visibility`, {
            isVisible,
        });
    }

    public fetchImages(selectedGames: GameMapInfo[], gamePreviews: Map<string, string>): void {
        const selectedIds = new Set(selectedGames.map((game) => game.id));

        Array.from(gamePreviews.keys())
            .filter((gameId) => !selectedIds.has(gameId))
            .forEach((gameId) => gamePreviews.delete(gameId));

        selectedGames.forEach((game) => {
            this.getGameMapPreview(game.id).subscribe({
                next: (imageData) => {
                    gamePreviews.set(game.id, imageData.previewImage || FALLBACK_PREVIEW_IMAGE);
                },
                error: () => {
                    gamePreviews.set(game.id, FALLBACK_PREVIEW_IMAGE);
                },
            });
        });
    }
}
