import { Injectable, OnDestroy } from '@angular/core';
import { SOCKET_CONNECT_EVENT, SOCKET_DISCONNECT_EVENT } from '@app/constants/socket.constants';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { environment } from '@env/environment';
import { Subject, Subscription } from 'rxjs';
import { io, Socket } from 'socket.io-client';

@Injectable({
    providedIn: 'root',
})
export class SocketService implements OnDestroy {
    private socket: Socket;
    private readonly connectionState$ = new Subject<boolean>();
    private readonly registeredEvents = new Set<string>();

    readonly isConnected$ = this.connectionState$.asObservable();

    constructor() {
        this.socket = io(environment.socketUrl, {
            transports: ['websocket'],
            upgrade: false,
            reconnection: true,
            reconnectionDelay: 1000,
            reconnectionDelayMax: 5000,
            reconnectionAttempts: 5,
        });

        this.setupConnections();
    }

    private setupConnections(): void {
        this.socket.on(SOCKET_CONNECT_EVENT, () => {
            this.connectionState$.next(true);
        });

        this.socket.on(SOCKET_DISCONNECT_EVENT, () => {
            this.connectionState$.next(false);
        });
    }

    // AI-Declaration: The methods on, once, emit, join, joinOnConnect, subscribe, where made using AI
    on<T = unknown>(eventName: string, callback: (data: T) => void): void {
        this.socket.on(eventName, callback);
    }

    once<T = unknown>(eventName: string, callback: (data: T) => void): void {
        this.socket.once(eventName, callback);
    }

    emit<T = unknown>(eventName: string, data?: T): void {
        this.socket.emit(eventName, data);
    }

    join<T = unknown>(eventName: string, data?: T): void {
        if (!this.socket.connected) {
            return;
        }

        this.emit(eventName, data);
    }

    joinOnConnect<T = unknown>(eventName: string, data?: T): Subscription {
        if (this.socket.connected) {
            this.emit(eventName, data);
        }

        return this.isConnected$.subscribe((connected) => {
            if (connected) {
                this.emit(eventName, data);
            }
        });
    }

    subscribe<T = void>(eventName: SocketEvents, subject: Subject<T>): void {
        this.on<T>(eventName, (data: T) => {
            subject.next(data);
        });
        this.registeredEvents.add(eventName);
    }

    unSubscribe(eventName: SocketEvents): void {
        this.socket.off(eventName);
    }

    isConnected(): boolean {
        return this.socket.connected;
    }

    getSocketId(): string {
        return this.socket.id || '';
    }

    ngOnDestroy(): void {
        for (const eventName of this.registeredEvents) {
            this.socket.off(eventName);
        }
        this.registeredEvents.clear();

        this.connectionState$.complete();

        this.socket.disconnect();
    }
}
