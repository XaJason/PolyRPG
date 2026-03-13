import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SELF_MESSAGE_LABEL } from '@app/constants/socket.constants';
import { ChatMessage } from '@app/interfaces/chat-message.interface';
import { PlayerService } from '@app/services/player/player.service';
import { SocketService } from '@app/services/socket/socket.service';
import { GAME_ID } from '@app/tokens';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { ReceiveMessagePayload } from '@common/interface/socket-emit-payloads.interface';
import { Subject } from 'rxjs';

@Injectable({
    providedIn: null,
})
export class ChatService {
    private readonly socketService = inject(SocketService);
    private readonly playerService = inject(PlayerService);
    private readonly gameId = inject(GAME_ID);
    private readonly destroyRef = inject(DestroyRef);
    private readonly messageReceived$ = new Subject<ReceiveMessagePayload>();

    public readonly messages = signal<ChatMessage[]>([]);

    public constructor() {
        const playerId = this.playerService.getPlayer()?.id;

        this.socketService.bindToSubject(SocketEvents.MessageReceived, this.messageReceived$);
        this.messageReceived$.pipe(takeUntilDestroyed()).subscribe((message: ReceiveMessagePayload) => {
            const chatMessage: ChatMessage = {
                user: message.senderName,
                text: message.message,
                time: this.formatTimestamp(message.time),
                isMe: false,
            };
            this.messages.update((msgs) => [...msgs, chatMessage]);
        });
        if (playerId) {
            this.socketService.joinOnConnect(SocketEvents.JoinGameRoom, { gameId: this.gameId, playerId }, this.destroyRef);
        }
        this.socketService.joinOnConnect(SocketEvents.JoinChatRoom, { gameId: this.gameId }, this.destroyRef);
        this.destroyRef.onDestroy(() => {
            this.socketService.unSubscribe(SocketEvents.MessageReceived);
        });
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
}
