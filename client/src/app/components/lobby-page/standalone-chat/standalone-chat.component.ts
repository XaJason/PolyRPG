import { Component } from '@angular/core';
import { ChatComponent } from '@app/components/lobby-page/chat/chat.component';

@Component({
    selector: 'app-standalone-chat',
    imports: [ChatComponent],
    templateUrl: './standalone-chat.component.html',
    styleUrl: './standalone-chat.component.scss',
})
export class StandaloneChatComponent {}
