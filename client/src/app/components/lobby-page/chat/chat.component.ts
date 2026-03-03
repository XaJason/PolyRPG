import {
    afterNextRender,
    Component,
    effect,
    ElementRef,
    inject,
    Injector,
    runInInjectionContext,
    signal,
    viewChild,
    WritableSignal,
} from '@angular/core';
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
    private messagesContainer = viewChild.required<ElementRef<HTMLDivElement>>('messagesContainer');
    private readonly injector = inject(Injector);
    private hasScrolledOnInitialRender = false;

    protected readonly chatMessageMaxLength = CHAT_MESSAGE_MAX_LENGTH;

    protected messages: WritableSignal<ChatMessage[]> = signal([
        { user: 'TOI', text: '', time: '12:00:01', isMe: true },
        { user: 'UNE AUTRE PERSONNE', text: "Message de l'autre personne", time: '12:00:02', isMe: false },
        { user: 'TOI', text: "Ceci est mon message que j'ai envoyé", time: '12:00:03', isMe: true },
    ]);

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
