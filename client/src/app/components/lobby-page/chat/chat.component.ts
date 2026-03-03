import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { CHAT_MESSAGE_MAX_LENGTH } from '@common/constants';

interface ChatMessage {
    user: string;
    text: string;
    time: string;
    isMe: boolean;
}

@Component({
    selector: 'app-chat',
    templateUrl: './chat.component.html',
    styleUrls: ['./chat.component.scss'],
    imports: [FormsModule, MatIconModule],
})
export class ChatComponent {
    protected inputFocused = signal(false);

    protected readonly chatMessageMaxLength = CHAT_MESSAGE_MAX_LENGTH;

    protected messages: WritableSignal<ChatMessage[]> = signal([
        { user: 'TOI', text: '', time: '12:00:01', isMe: true },
        { user: 'UNE AUTRE PERSONNE', text: "Message de l'autre personne", time: '12:00:02', isMe: false },
        { user: 'TOI', text: "Ceci est mon message que j'ai envoyé", time: '12:00:03', isMe: true },
    ]);
    newMessage: string = '';

    sendMessage() {
        if (this.newMessage.trim() && this.newMessage.length <= this.chatMessageMaxLength) {
            this.messages.update((messages) => [
                ...messages,
                {
                    user: 'TOI',
                    text: this.newMessage,
                    time: new Date().toLocaleTimeString(),
                    isMe: true,
                },
            ]);

            this.newMessage = '';
        }
    }
}
