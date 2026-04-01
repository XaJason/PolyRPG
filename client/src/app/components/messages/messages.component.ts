import { Component, signal } from '@angular/core';
import { ChatComponent } from '@app/components/lobby-page/chat/chat.component';
import { GameLogsComponent } from '@app/components/game/game-logs/game-logs.component';

export enum MessagesTabValue {
    Chat = 'chat',
    Log = 'log',
}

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
