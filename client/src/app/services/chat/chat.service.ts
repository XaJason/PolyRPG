import { Injectable, OnDestroy, inject, signal } from '@angular/core';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { Subject, Subscription } from 'rxjs';
import { SocketService } from '@app/services/socket/socket.service';
import { ReceiveMessagePayload, SendMessagePayload } from '@common/interface/socket-emit-payloads.interface';
import { ChatMessage } from '@common/interface/chat-message.interface';
import { GAME_ID } from '@app/tokens';

const SELF_MESSAGE_LABEL = 'TOI';

@Injectable({
    providedIn: 'root',
})
export class ChatService implements OnDestroy {
    private socketService = inject(SocketService);
    private gameId = inject(GAME_ID);
    private subscriptions = new Subscription();
    private messageReceived$ = new Subject<ReceiveMessagePayload>();

    readonly messages = signal<ChatMessage[]>([]);

    constructor() {
        this.socketService.subscribe(SocketEvents.MessageReceived, this.messageReceived$);
        this.subscriptions.add(
            this.messageReceived$.subscribe((message: ReceiveMessagePayload) => {
                const chatMessage: ChatMessage = {
                    user: message.senderName,
                    text: message.message,
                    time: message.time,
                    isMe: false,
                };
                this.messages.update((msgs) => [...msgs, chatMessage]);
            }),
        );
        this.subscriptions.add(this.socketService.joinOnConnect(SocketEvents.JoinChatRoom, { gameId: this.gameId }));
    }

    sendMessage(payload: SendMessagePayload): void {
        this.socketService.emit(SocketEvents.SendMessage, payload);
        const myMessage: ChatMessage = {
            user: SELF_MESSAGE_LABEL,
            text: payload.message,
            time: new Date().toISOString(),
            isMe: true,
        };
        this.messages.update((msgs) => [...msgs, myMessage]);
    }

    ngOnDestroy(): void {
        this.subscriptions.unsubscribe();
        this.socketService.unSubscribe(SocketEvents.MessageReceived);
    }
}
