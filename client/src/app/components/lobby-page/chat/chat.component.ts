import { Component, inject, Input, OnDestroy, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { SocketService } from '@app/services/socket.service';

@Component({
    selector: 'app-chat',
    templateUrl: './chat.component.html',
    styleUrls: ['./chat.component.scss'],
    imports: [FormsModule, MatIconModule],
})
export class ChatComponent implements OnInit, OnDestroy {
    private socketService = inject(SocketService);
    @Input({ required: true }) roomId!: string;
    protected newMessage = signal('');
    protected readonly messages = this.socketService.messages;
    protected readonly myId = this.socketService.socketId;

    ngOnInit() {
        if (this.roomId) {
            this.socketService.joinRoom(this.roomId);
        }
    }

    ngOnDestroy() {
        if (this.roomId) {
            this.socketService.leaveRoom(this.roomId);
        }
    }

    protected sendMessage() {
        const text = this.newMessage().trim();
        if (text && this.roomId) {
            this.socketService.sendChatMessage(this.roomId, text);
            this.newMessage.set('');
        }
    }
}
