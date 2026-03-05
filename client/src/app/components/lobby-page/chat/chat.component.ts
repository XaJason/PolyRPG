import {
    afterNextRender,
    Component,
    effect,
    ElementRef,
    inject,
    Injector,
    input,
    model,
    OnDestroy,
    OnInit,
    runInInjectionContext,
    signal,
    viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { SocketService } from '@app/services/socket.service';
import { CHAT_MESSAGE_MAX_LENGTH } from '@common/constants';

@Component({
    selector: 'app-chat',
    templateUrl: './chat.component.html',
    styleUrls: ['./chat.component.scss'],
    imports: [FormsModule, MatIconModule],
})
export class ChatComponent implements OnInit, OnDestroy {
    private socketService = inject(SocketService);
    roomId = input.required<string>();
    protected newMessage = model('');
    protected readonly messages = this.socketService.messages;
    protected readonly myId = this.socketService.socketId;

    protected inputFocused = signal(false);
    private messagesContainer = viewChild.required<ElementRef<HTMLDivElement>>('messagesContainer');
    private readonly injector = inject(Injector);
    private hasScrolledOnInitialRender = false;

    protected readonly chatMessageMaxLength = CHAT_MESSAGE_MAX_LENGTH;

    constructor() {
        effect(() => {
            this.messages();
            // This approach was recommended by AI to avoid a race condition between the signal's emission and the div re-rendering
            runInInjectionContext(this.injector, () => {
                afterNextRender(() => {
                    const messagesContainer = this.messagesContainer().nativeElement;
                    messagesContainer.scrollTo({
                        top: messagesContainer.scrollHeight,
                        behavior: this.hasScrolledOnInitialRender ? 'smooth' : 'auto',
                    });
                    this.hasScrolledOnInitialRender = true;
                });
            });
        });
    }

    ngOnInit() {
        if (this.roomId) {
            this.socketService.joinRoom(this.roomId());
        }
    }

    ngOnDestroy() {
        if (this.roomId) {
            this.socketService.leaveRoom(this.roomId());
        }
    }

    protected sendMessage() {
        const text = this.newMessage().trim();
        if (text && this.roomId) {
            this.socketService.sendChatMessage(this.roomId(), text);
            this.newMessage.set('');
        }
    }
}
