import { AsyncPipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ChatComponent } from '@app/components/lobby-page/chat/chat.component';
import { PlayerAvatarComponent } from '@app/components/lobby-page/player-avatar/player-avatar.component';
import { NavBarComponent } from '@app/components/nav-bar/nav-bar.component';
import { DEFAULT_LOBBY_ID } from '@app/constants/app.constants';
import { NavBarButton } from '@app/interfaces/nav-bar-button.interface';
import { ChatService } from '@app/services/chat/chat.service';
import { LobbyService } from '@app/services/lobby/lobby.service';
import { PlayerService } from '@app/services/player/player.service';
import { GAME_ID } from '@app/tokens';
import { GameInfo } from '@common/interface/game.interface';
import { Observable } from 'rxjs';

@Component({
    selector: 'app-lobby-page',
    templateUrl: './lobby-page.component.html',
    styleUrls: ['./lobby-page.component.scss'],
    imports: [NavBarComponent, PlayerAvatarComponent, ChatComponent, AsyncPipe],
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
    private readonly lobbyService = inject(LobbyService);
    private readonly playerService = inject(PlayerService);

    protected readonly currentPlayerId: string | null = this.playerService.getPlayer()?.id ?? null;
    protected readonly lobby$: Observable<GameInfo | null> = this.lobbyService.lobby$;

    // TODO: Replace with actual host check logic
    protected readonly isClientHost = signal(true);

    protected readonly hostNavButtons: NavBarButton[] = [
        {
            icon: 'play_arrow',
            label: 'Démarrer la partie',
            action: () => {
                this.onStartClicked();
            },
        },
    ];

    private onStartClicked() {
        // TODO: Implement start game logic
    }
}
