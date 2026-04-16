import {
    afterNextRender,
    Component,
    effect,
    ElementRef,
    inject,
    Injector,
    input,
    model,
    runInInjectionContext,
    signal,
    viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { ChatService } from '@app/services/chat/chat.service';
import { PlayerService } from '@app/services/player/player.service';
import { CHAT_MESSAGE_MAX_LENGTH } from '@common/common.constants';

@Component({
    selector: 'app-chat',
    templateUrl: './chat.component.html',
    styleUrls: ['./chat.component.scss'],
    imports: [FormsModule, MatIconModule],
})
export class ChatComponent {
    private chatService = inject(ChatService);
    private playerService = inject(PlayerService);

    readonly showTitle = input(false);

    protected newMessage = model('');
    protected readonly messages = this.chatService.getMessages();

    protected inputFocused = signal(false);
    private messagesContainer = viewChild.required<ElementRef<HTMLDivElement>>('messagesContainer');
    private readonly injector = inject(Injector);
    private hasScrolledOnInitialRender = false;
    protected readonly chatMessageMaxLength = CHAT_MESSAGE_MAX_LENGTH;

    protected get playerName(): string {
        return this.playerService.getPlayer()?.name ?? '';
    }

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

    protected handleKeydown(event: KeyboardEvent) {
        if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            this.sendMessage();
        }
    }

    protected sendMessage() {
        const text = this.newMessage().trim();
        this.newMessage.set(text);
        if (text) {
            this.chatService.sendMessage(text);
            this.newMessage.set('');
        }
    }
}
