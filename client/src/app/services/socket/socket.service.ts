import { DestroyRef, Injectable, OnDestroy } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { environment } from '@env/environment';
import { Subject } from 'rxjs';
import { io, Socket } from 'socket.io-client';

@Injectable({
    providedIn: 'root',
})
export class SocketService implements OnDestroy {
    private socket: Socket;
    private readonly connectionState$ = new Subject<boolean>();
    private readonly registeredEvents = new Set<string>();

    public readonly isConnected$ = this.connectionState$.asObservable();

    public constructor() {
        this.socket = io(environment.socketUrl, {
            transports: ['websocket'],
            upgrade: false,
            closeOnBeforeunload: true,
            reconnection: true,
            reconnectionDelay: 1000,
            reconnectionDelayMax: 5000,
            reconnectionAttempts: 5,
        });

        this.setupConnections();
    }

    private setupConnections(): void {
        this.socket.on(SocketEvents.Connect, () => {
            this.connectionState$.next(true);
        });

        this.socket.on(SocketEvents.Disconnect, () => {
            this.connectionState$.next(false);
        });
    }

    // AI-Declaration: The methods on, once, emit, join, joinOnConnect, subscribe, where made using AI
    public on<T = unknown>(eventName: string, callback: (data: T) => void): void {
        this.socket.on(eventName, callback);
    }

    public once<T = unknown>(eventName: string, callback: (data: T) => void): void {
        this.socket.once(eventName, callback);
    }

    public emit<T = unknown>(eventName: string, data?: T): void {
        this.socket.emit(eventName, data);
    }

    // Intentionally emit even when disconnected: socket.io buffers outgoing
    // events and flushes them automatically on reconnection.
    public join<T = unknown>(eventName: string, data?: T): void {
        this.emit(eventName, data);
    }

    public joinOnConnect<T = unknown>(eventName: string, data: T | undefined, destroyRef: DestroyRef): void {
        if (this.socket.connected) {
            this.emit(eventName, data);
        }

        this.isConnected$.pipe(takeUntilDestroyed(destroyRef)).subscribe((connected) => {
            if (connected) {
                this.emit(eventName, data);
            }
        });
    }

    public bindToSubject<T = void>(eventName: SocketEvents, subject: Subject<T>): void {
        this.on<T>(eventName, (data: T) => {
            subject.next(data);
        });
        this.registeredEvents.add(eventName);
    }

    public subscribe<T = void>(eventName: SocketEvents, callback: (data: T) => void): void {
        this.on<T>(eventName, callback);
        this.registeredEvents.add(eventName);
    }

    public unSubscribe(eventName: SocketEvents): void {
        this.socket.off(eventName);
    }

    public disconnect(): void {
        this.socket.disconnect();
    }

    public connect(): void {
        this.socket.connect();
    }

    public isConnected(): boolean {
        return this.socket.connected;
    }

    public getSocketId(): string {
        return this.socket.id || '';
    }

    public ngOnDestroy(): void {
        for (const eventName of this.registeredEvents) {
            this.socket.off(eventName);
        }
        this.registeredEvents.clear();

        this.connectionState$.complete();

        this.socket.disconnect();
    }
}
