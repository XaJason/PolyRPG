import { Component, inject } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { ChatComponent } from '@app/components/lobby-page/chat/chat.component';
import { PlayerAvatarComponent } from '@app/components/lobby-page/player-avatar/player-avatar.component';
import { NavBarComponent } from '@app/components/nav-bar/nav-bar.component';
import { LobbyService } from '@app/services/lobby.service';
import { PlayerService } from '@app/services/player.service';
import { GameInfo } from '@common/interface/game.interface';
import { Observable } from 'rxjs';

const DEFAULT_LOBBY_ID = 'lobby-default';

@Component({
    selector: 'app-lobby-page',
    templateUrl: './lobby-page.component.html',
    styleUrls: ['./lobby-page.component.scss'],
    imports: [NavBarComponent, PlayerAvatarComponent, ChatComponent, AsyncPipe],
})
export class LobbyPageComponent {
    protected roomId: string = `${this.route.snapshot.paramMap.get('id') ?? DEFAULT_LOBBY_ID}-chat`;
    protected readonly currentPlayerId: string | null = this.playerService.getPlayer()?.id ?? null;
    protected readonly lobby$: Observable<GameInfo | null> = this.lobbyService.lobby$;

    private readonly lobbyService = inject(LobbyService);
    private readonly playerService = inject(PlayerService);
    private route = inject(ActivatedRoute);
}
