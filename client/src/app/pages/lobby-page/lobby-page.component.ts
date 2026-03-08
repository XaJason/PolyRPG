import { Component, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ChatComponent } from '@app/components/lobby-page/chat/chat.component';
import { PlayerAvatarComponent } from '@app/components/lobby-page/player-avatar/player-avatar.component';
import { NavBarComponent } from '@app/components/nav-bar/nav-bar.component';
import { DEFAULT_LOBBY_ID } from '@app/constants/app.constants';
import { ChatService } from '@app/services/chat/chat.service';
import { GAME_ID } from '@app/tokens';
import { SocketRooms } from '@common/enum/rooms.enum';

@Component({
    selector: 'app-lobby-page',
    templateUrl: './lobby-page.component.html',
    styleUrls: ['./lobby-page.component.scss'],
    imports: [NavBarComponent, PlayerAvatarComponent, ChatComponent],
    providers: [
        {
            provide: GAME_ID,
            useFactory: (route: ActivatedRoute) => route.snapshot.queryParamMap.get('gameId') ?? DEFAULT_LOBBY_ID,
            deps: [ActivatedRoute],
        },
        ChatService,
    ],
})
export class LobbyPageComponent {
    private readonly route = inject(ActivatedRoute);
    private readonly queryParams = this.route.snapshot.queryParamMap;
    protected roomId: string = `${SocketRooms.ChatRoom}${this.queryParams.get('gameId') ?? DEFAULT_LOBBY_ID}`;
}
