import { Component, inject, model, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { ChatService } from '@app/services/chat/chat.service';
import { CHAT_MESSAGE_MAX_LENGTH } from '@common/constants';

@Component({
    selector: 'app-chat',
    templateUrl: './chat.component.html',
    styleUrls: ['./chat.component.scss'],
    imports: [FormsModule, MatIconModule],
})
export class ChatComponent {
    private chatService = inject(ChatService);
    protected newMessage = model('');
    protected readonly messages = this.chatService.messages;

    protected inputFocused = signal(false);
    protected readonly chatMessageMaxLength = CHAT_MESSAGE_MAX_LENGTH;

    protected sendMessage() {
        const text = this.newMessage().trim();
        if (text) {
            this.chatService.sendMessage(text);
            this.newMessage.set('');
        }
    }
}
