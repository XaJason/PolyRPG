import { Injectable, OnDestroy, inject, signal } from '@angular/core';
import { SELF_MESSAGE_LABEL } from '@app/constants/socket.constants';
import { ChatMessage } from '@app/interfaces/chat-message.interface';
import { SocketService } from '@app/services/socket/socket.service';
import { GAME_ID } from '@app/tokens';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { ReceiveMessagePayload } from '@common/interface/socket-emit-payloads.interface';
import { Subject, Subscription } from 'rxjs';

@Injectable({
    providedIn: null,
})
export class ChatService implements OnDestroy {
    private readonly socketService = inject(SocketService);
    private readonly gameId = inject(GAME_ID);
    private readonly subscriptions = new Subscription();
    private readonly messageReceived$ = new Subject<ReceiveMessagePayload>();

    public readonly messages = signal<ChatMessage[]>([]);

    public constructor() {
        this.socketService.subscribe(SocketEvents.MessageReceived, this.messageReceived$);
        this.subscriptions.add(
            this.messageReceived$.subscribe((message: ReceiveMessagePayload) => {
                const chatMessage: ChatMessage = {
                    user: message.senderName,
                    text: message.message,
                    time: this.formatTimestamp(message.time),
                    isMe: false,
                };
                this.messages.update((msgs) => [...msgs, chatMessage]);
            }),
        );
        this.subscriptions.add(this.socketService.joinOnConnect(SocketEvents.JoinChatRoom, { gameId: this.gameId }));
    }

    public sendMessage(message: string): void {
        this.socketService.emit(SocketEvents.SendMessage, { gameId: this.gameId, message });
        const myMessage: ChatMessage = {
            user: SELF_MESSAGE_LABEL,
            text: message,
            time: this.formatTimestamp(new Date().toISOString()),
            isMe: true,
        };
        this.messages.update((msgs) => [...msgs, myMessage]);
    }

    private formatTimestamp(isoString: string): string {
        const date = new Date(isoString);
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    }

    public ngOnDestroy(): void {
        this.subscriptions.unsubscribe();
        this.socketService.unSubscribe(SocketEvents.MessageReceived);
    }
}
