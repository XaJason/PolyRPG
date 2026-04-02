import { Component, signal } from '@angular/core';
import { GameLogsComponent } from '@app/components/game/game-logs/game-logs.component';
import { ChatComponent } from '@app/components/lobby-page/chat/chat.component';
import { MessagesTabValue } from '@app/enums/messages-tab-value.enum';

interface MessagesTab {
    readonly label: string;
    readonly value: MessagesTabValue;
}

@Component({
    selector: 'app-messages',
    imports: [ChatComponent, GameLogsComponent],
    templateUrl: './messages.component.html',
    styleUrl: './messages.component.scss',
})
export class MessagesComponent {
    protected readonly tabs: readonly MessagesTab[] = [
        { label: 'CHAT', value: MessagesTabValue.Chat },
        { label: 'LOG', value: MessagesTabValue.Log },
    ];

    protected readonly tabValues = MessagesTabValue;
    protected readonly activeTab = signal<MessagesTabValue>(MessagesTabValue.Chat);

    protected setActiveTab(tab: MessagesTabValue): void {
        this.activeTab.set(tab);
    }
}
