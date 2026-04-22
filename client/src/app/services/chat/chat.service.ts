import { Injectable, Signal, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SELF_MESSAGE_LABEL } from '@app/constants/socket.constants';
import { ChatMessage } from '@app/interfaces/chat-message.interface';
import { PlayerService } from '@app/services/player/player.service';
import { SocketService } from '@app/services/socket/socket.service';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { ReceiveMessagePayload } from '@common/interface/socket-emit-payloads.interface';
import { Subject } from 'rxjs';

@Injectable({
    providedIn: 'root',
})
export class ChatService {
    private readonly socketService = inject(SocketService);
    private readonly playerService = inject(PlayerService);
    private readonly messageReceived$ = new Subject<ReceiveMessagePayload>();
    private gameId: string | null = null;
    private messageCount = 0;

    private readonly messagesSignal = signal<ChatMessage[]>([]);

    getMessages(): Signal<ChatMessage[]> {
        return this.messagesSignal.asReadonly();
    }

    constructor() {
        this.socketService.bindToSubject(SocketEvents.MessageReceived, this.messageReceived$);
        this.messageReceived$.pipe(takeUntilDestroyed()).subscribe((message: ReceiveMessagePayload) => {
            const chatMessage: ChatMessage = {
                id: this.messageCount++,
                user: message.senderName,
                text: message.message,
                time: this.formatTimestamp(message.time),
                isMe: false,
            };
            this.messagesSignal.update((msgs) => [...msgs, chatMessage]);
        });

        const isConnected$ = this.socketService.isConnected$;
        isConnected$.pipe(takeUntilDestroyed()).subscribe((connected) => {
            if (connected) this.joinCurrentRooms();
        });
    }

    initialize(gameId: string): void {
        if (this.gameId !== gameId) {
            this.gameId = gameId;
            this.messagesSignal.set([]);
        }

        this.joinCurrentRooms();
    }

    reset(): void {
        this.gameId = null;
        this.messagesSignal.set([]);
    }

    sendMessage(message: string): void {
        if (!this.gameId) return;

        this.socketService.emit(SocketEvents.SendMessage, { gameId: this.gameId, message });
        const myMessage: ChatMessage = {
            id: this.messageCount++,
            user: this.playerService.getPlayer()?.name ?? SELF_MESSAGE_LABEL,
            text: message,
            time: this.formatTimestamp(new Date().toISOString()),
            isMe: true,
        };
        this.messagesSignal.update((msgs) => [...msgs, myMessage]);
    }

    private formatTimestamp(isoString: string): string {
        const date = new Date(isoString);
        return new Intl.DateTimeFormat(navigator.language, {
            hour: 'numeric',
            minute: '2-digit',
            second: '2-digit',
        }).format(date);
    }

    private joinCurrentRooms(): void {
        if (!this.gameId) return;

        this.socketService.join(SocketEvents.JoinChatRoom, { gameId: this.gameId });
    }
}
