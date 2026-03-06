import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ChatComponent } from '@app/components/lobby-page/chat/chat.component';
import { PlayerAvatarComponent } from '@app/components/lobby-page/player-avatar/player-avatar.component';
import { NavBarComponent } from '@app/components/nav-bar/nav-bar.component';

const DEFAULT_LOBBY_ID = 'lobby-default';

@Component({
    selector: 'app-lobby-page',
    templateUrl: './lobby-page.component.html',
    styleUrls: ['./lobby-page.component.scss'],
    imports: [NavBarComponent, PlayerAvatarComponent, ChatComponent],
})
export class LobbyPageComponent {
    private route = inject(ActivatedRoute);
    protected roomId: string = `${this.route.snapshot.queryParamMap.get('gameId') ?? DEFAULT_LOBBY_ID}-chat`;
}
