import { Injectable, OnDestroy, inject, signal } from '@angular/core';
import { SELF_MESSAGE_LABEL } from '@app/constants/socket.constants';
import { ChatMessage } from '@app/interfaces/chat-message.interface';
import { SocketService } from '@app/services/socket/socket.service';
import { GAME_ID } from '@app/tokens';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { ReceiveMessagePayload, SendMessagePayload } from '@common/interface/socket-emit-payloads.interface';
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
                    time: message.time,
                    isMe: false,
                };
                this.messages.update((msgs) => [...msgs, chatMessage]);
            }),
        );
        this.subscriptions.add(this.socketService.joinOnConnect(SocketEvents.JoinChatRoom, { gameId: this.gameId }));
    }

    public sendMessage(payload: SendMessagePayload): void {
        this.socketService.emit(SocketEvents.SendMessage, payload);
        const myMessage: ChatMessage = {
            user: SELF_MESSAGE_LABEL,
            text: payload.message,
            time: new Date().toISOString(),
            isMe: true,
        };
        this.messages.update((msgs) => [...msgs, myMessage]);
    }

    public ngOnDestroy(): void {
        this.subscriptions.unsubscribe();
        this.socketService.unSubscribe(SocketEvents.MessageReceived);
    }
}
