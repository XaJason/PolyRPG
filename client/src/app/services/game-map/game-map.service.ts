import { HttpClient } from '@angular/common/http';
import { DestroyRef, Injectable, inject } from '@angular/core';
import { Message } from '@app/interfaces/message.interface';
import { SocketService } from '@app/services/socket/socket.service';
import { SocketEvents } from '@common/enum/socket-events.enum';
import {
    GameMap,
    GameMapCreationCall,
    GameMapCreationResponse,
    GameMapInfo,
    GameMapPreviewMetadata,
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

    readonly gameMapUpdated$ = new Subject<void>();

    constructor() {
        this.socketService.joinOnConnect(SocketEvents.JoinGameMapRoom, undefined, this.destroyRef);
        this.socketService.bindToSubject(SocketEvents.GameMapUpdated, this.gameMapUpdated$);
        this.destroyRef.onDestroy(() => {
            this.socketService.unSubscribe(SocketEvents.GameMapUpdated);
        });
    }

    getAllGameMaps(): Observable<GameMapInfo[]> {
        return this.http.get<GameMapInfo[]>(this.apiUrl);
    }

    updateGameMapPreview(id: string, previewFile: Blob): Observable<GameMapPreviewMetadata> {
        const formData = new FormData();
        formData.append('previewImage', previewFile);

        return this.http.put<GameMapPreviewMetadata>(`${this.apiUrl}/${id}/preview`, formData);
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
}
