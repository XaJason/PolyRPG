import { Component, inject, input, model } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { ChatService } from '@app/services/chat/chat.service';

@Component({
    selector: 'app-chat',
    templateUrl: './chat.component.html',
    styleUrls: ['./chat.component.scss'],
    imports: [FormsModule, MatIconModule],
})
export class ChatComponent {
    private chatService = inject(ChatService);
    public roomId = input.required<string>();
    protected newMessage = model('');
    protected readonly messages = this.chatService.messages;

    protected sendMessage() {
        const text = this.newMessage().trim();
        if (text && this.roomId()) {
            this.chatService.sendMessage({ gameId: this.roomId(), message: text });
            this.newMessage.set('');
        }
    }
}
