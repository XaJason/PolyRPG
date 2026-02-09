import { Injectable } from '@angular/core';
import { GameEvents } from '@common/enum/game-events.enum';
import { environment } from '@env/environment';
import { Subject } from 'rxjs';
import { io, Socket } from 'socket.io-client';

const SOCKET_CONNECT_EVENT = 'connect';

@Injectable({
    providedIn: 'root',
})
export class SocketService {
    private socket: Socket;
    private reloadSubject = new Subject<void>();

    readonly onReloadRequested$ = this.reloadSubject.asObservable();

    constructor() {
        this.socket = io(environment.socketUrl, {
            transports: ['websocket'],
            upgrade: false,
        });

        this.setupListeners();
    }

    private setupListeners() {
        this.socket.on(GameEvents.RequestReload, () => {
            this.reloadSubject.next();
        });

        this.socket.on(SOCKET_CONNECT_EVENT, () => {
            this.socket.emit(GameEvents.JoinAdminRoom);
        });
    }
}
