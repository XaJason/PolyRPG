import { Component, inject } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { ChatComponent } from '@app/components/lobby-page/chat/chat.component';
import { PlayerAvatarComponent } from '@app/components/lobby-page/player-avatar/player-avatar.component';
import { NavBarComponent } from '@app/components/nav-bar/nav-bar.component';
import { LobbyService } from '@app/services/lobby.service';
import { GameInfo } from '@common/interface/game.interface';
import { Observable } from 'rxjs';

@Component({
    selector: 'app-lobby-page',
    templateUrl: './lobby-page.component.html',
    styleUrls: ['./lobby-page.component.scss'],
    imports: [NavBarComponent, PlayerAvatarComponent, ChatComponent, AsyncPipe],
})
export class LobbyPageComponent {
    private readonly lobbyService = inject(LobbyService);

    protected readonly lobby$: Observable<GameInfo | null> = this.lobbyService.lobby$;
}
