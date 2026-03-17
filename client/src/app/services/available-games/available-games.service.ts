import { HttpClient } from '@angular/common/http';
import { DestroyRef, Injectable, inject } from '@angular/core';
import { SocketService } from '@app/services/socket/socket.service';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { GameInfo } from '@common/interface/game.interface';
import { environment } from '@env/environment';
import { Observable, Subject } from 'rxjs';

@Injectable({
    providedIn: 'root',
})
export class AvailableGamesService {
    private readonly http = inject(HttpClient);
    private readonly socketService = inject(SocketService);
    private readonly destroyRef = inject(DestroyRef);

    readonly onAvailableGamesUpdated$ = new Subject<void>();
    private readonly apiUrl = `${environment.serverUrl}/game`;

    constructor() {
        this.socketService.joinOnConnect(SocketEvents.JoinAvailableGamesRoom, undefined, this.destroyRef);
        this.socketService.bindToSubject(SocketEvents.AvailableGamesUpdated, this.onAvailableGamesUpdated$);
        this.destroyRef.onDestroy(() => {
            this.socketService.unSubscribe(SocketEvents.AvailableGamesUpdated);
        });
    }

    getAvailableGames(): Observable<GameInfo[]> {
        return this.http.get<GameInfo[]>(this.apiUrl);
    }
}
