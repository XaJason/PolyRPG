import { Injectable } from '@angular/core';
import { GameEvents } from '@common/enum/game-events.enum';
import { environment } from '@env/environment';
import { Subject } from 'rxjs';
import { io, Socket } from 'socket.io-client';

@Injectable({
    providedIn: 'root',
})
export class SocketService {
    private socket: Socket;
    private reloadSubject = new Subject<void>();

    onReloadRequested$ = this.reloadSubject.asObservable();

    constructor() {
        this.socket = io(environment.socketUrl, {
            transports: ['websocket'],
            upgrade: false,
        });

        this.setupListeners();
    }

    private setupListeners() {
        this.socket.on(GameEvents.REQUEST_RELOAD, () => {
            this.reloadSubject.next();
        });

        this.socket.on('connect', () => {
            this.socket.emit(GameEvents.JOIN_ADMIN_ROOM);
        });
    }
}
