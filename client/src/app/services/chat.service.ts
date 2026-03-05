import { Injectable, OnDestroy, inject, Inject, InjectionToken, signal } from '@angular/core';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { Subject, Subscription } from 'rxjs';
import { SocketService } from './socket.service';
import { ReceiveMessagePayload, SendMessagePayload } from '@common/interface/socket-emit-payloads.interface';
import { ChatMessage } from '@common/interface/chat-message.interface';

export const GAME_ID = new InjectionToken<string>('gameId');

@Injectable({
    providedIn: 'root',
})
export class ChatService implements OnDestroy {
    private socketService = inject(SocketService);
    private subscriptions = new Subscription();
    private messageReceived$ = new Subject<ReceiveMessagePayload>();

    readonly messages = signal<ChatMessage[]>([]);

    constructor(@Inject(GAME_ID) gameId: string) {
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
        this.subscriptions.add(this.socketService.joinOnConnect(SocketEvents.JoinGameRoom, { gameId }));
    }

    sendMessage(payload: SendMessagePayload): void {
        this.socketService.emit(SocketEvents.SendMessage, payload);
        const myMessage: ChatMessage = {
            user: 'TOI',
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
