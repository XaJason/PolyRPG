import { Injectable, signal } from '@angular/core';
import { ChatEvents } from '@common/enum/chat-events.enum';
import { GameEvents } from '@common/enum/game-events.enum';
import { ChatMessage } from '@common/interface/chat-message.interface';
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
    readonly messages = signal<ChatMessage[]>([]);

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

        this.socket.on(ChatEvents.RoomMessage, (data) => {
            const isMe = data.user === this.socket.id;
            const message: ChatMessage = {
                ...data,
                isMe,
            };
            this.messages.update((prev) => [...prev, message]);
        });
    }

    joinRoom(roomId: string) {
        this.messages.set([]);
        this.socket.emit(ChatEvents.JoinRoom, roomId);
    }

    leaveRoom(roomId: string) {
        this.socket.emit(ChatEvents.LeaveRoom, roomId);
        this.messages.set([]);
    }

    sendChatMessage(roomId: string, text: string) {
        this.socket.emit(ChatEvents.RoomMessage, {
            roomId,
            message: text,
        });
    }
}
