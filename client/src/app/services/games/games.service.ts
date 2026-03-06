import { HttpClient } from '@angular/common/http';
import { Injectable, OnDestroy, inject } from '@angular/core';
import { SocketService } from '@app/services/socket/socket.service';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { GameInfo } from '@common/interface/game.interface';
import { environment } from '@env/environment';
import { Observable, Subject, Subscription } from 'rxjs';

@Injectable({
    providedIn: 'root',
})
export class GamesService implements OnDestroy {
    private readonly http = inject(HttpClient);
    private readonly socketService = inject(SocketService);
    private readonly subscriptions = new Subscription();

    readonly onAvailableGamesUpdated$ = new Subject<void>();
    private readonly apiUrl = `${environment.serverUrl}/game`;

    constructor() {
        this.subscriptions.add(this.socketService.joinOnConnect(SocketEvents.JoinAvailableGamesRoom));
        this.socketService.subscribe(SocketEvents.AvailableGamesUpdated, this.onAvailableGamesUpdated$);
    }

    getAllGames(): Observable<GameInfo[]> {
        return this.http.get<GameInfo[]>(this.apiUrl);
    }

    ngOnDestroy(): void {
        this.subscriptions.unsubscribe();
        this.socketService.unSubscribe(SocketEvents.AvailableGamesUpdated);
    }
}
