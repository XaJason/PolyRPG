import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';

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
    messages: ChatMessage[] = [
        { user: 'TOI', text: '', time: '12:00:01', isMe: true },
        { user: 'UNE AUTRE PERSONNE', text: "Message de l'autre personne", time: '12:00:02', isMe: false },
        { user: 'TOI', text: "Ceci est mon message que j'ai envoyé", time: '12:00:03', isMe: true },
    ];
    newMessage: string = '';

    sendMessage() {
        if (this.newMessage.trim()) {
            this.messages.push({
                user: 'YOU',
                text: this.newMessage,
                time: new Date().toLocaleTimeString(),
                isMe: true,
            });
            this.newMessage = '';
        }
    }
}
