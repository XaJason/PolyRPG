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
    private mainSocket: Socket;
    private chatSocket: Socket;
    private reloadSubject = new Subject<void>();

    readonly onReloadRequested$ = this.reloadSubject.asObservable();
    readonly messages = signal<ChatMessage[]>([]);
    readonly socketId = signal<string | undefined>(undefined);

    constructor() {
        this.mainSocket = io(environment.socketUrl, { transports: ['websocket'] });
        this.chatSocket = io(`${environment.socketUrl}/chat`, { transports: ['websocket'] });

        this.setupListeners();
    }

    private setupListeners() {
        this.mainSocket.on(GameEvents.RequestReload, () => {
            this.reloadSubject.next();
        });

        this.mainSocket.on(SOCKET_CONNECT_EVENT, () => {
            this.mainSocket.emit(GameEvents.JoinAdminRoom);
        });

        this.chatSocket.on(SOCKET_CONNECT_EVENT, () => {
            this.socketId.set(this.chatSocket.id);
        });

        this.chatSocket.on(ChatEvents.RoomMessage, (data: ChatMessage) => {
            this.messages.update((prev) => [...prev, data]);
        });
    }

    joinRoom(roomId: string) {
        this.messages.set([]);
        this.chatSocket.emit(ChatEvents.JoinRoom, roomId);
    }

    leaveRoom(roomId: string) {
        this.chatSocket.emit(ChatEvents.LeaveRoom, roomId);
        this.messages.set([]);
    }

    sendChatMessage(roomId: string, text: string) {
        this.chatSocket.emit(ChatEvents.RoomMessage, {
            roomId,
            message: text,
        });
    }
}
