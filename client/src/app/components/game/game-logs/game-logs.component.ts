import { afterNextRender, Component, effect, ElementRef, inject, Injector, runInInjectionContext, viewChild } from '@angular/core';
import { ChatService } from '@app/services/chat/chat.service';

@Component({
    selector: 'app-game-logs',
    imports: [],
    templateUrl: './game-logs.component.html',
    styleUrl: './game-logs.component.scss',
})
export class GameLogsComponent {
    // TODO: Change for LogsService
    private readonly chatService = inject(ChatService);
    private readonly injector = inject(Injector);
    private logsContainer = viewChild.required<ElementRef<HTMLDivElement>>('logsContainer');
    private hasScrolledOnInitialRender = false;

    protected readonly logs = this.chatService.messages;

    constructor() {
        effect(() => {
            this.logs();

            runInInjectionContext(this.injector, () => {
                afterNextRender(() => {
                    const logsContainerElement = this.logsContainer().nativeElement;
                    logsContainerElement.scrollTo({
                        top: logsContainerElement.scrollHeight,
                        behavior: this.hasScrolledOnInitialRender ? 'smooth' : 'auto',
                    });
                    this.hasScrolledOnInitialRender = true;
                });
            });
        });
    }
}
