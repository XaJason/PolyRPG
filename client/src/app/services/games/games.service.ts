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
export class GamesService {
    private readonly http = inject(HttpClient);
    private readonly socketService = inject(SocketService);
    private readonly destroyRef = inject(DestroyRef);

    public readonly onAvailableGamesUpdated$ = new Subject<void>();
    private readonly apiUrl = `${environment.serverUrl}/game`;

    public constructor() {
        this.socketService.joinOnConnect(SocketEvents.JoinAvailableGamesRoom, undefined, this.destroyRef);
        this.socketService.bindToSubject(SocketEvents.AvailableGamesUpdated, this.onAvailableGamesUpdated$);
        this.destroyRef.onDestroy(() => {
            this.socketService.unSubscribe(SocketEvents.AvailableGamesUpdated);
        });
    }

    public getAllGames(): Observable<GameInfo[]> {
        return this.http.get<GameInfo[]>(this.apiUrl);
    }
}
