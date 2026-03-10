import { AsyncPipe } from '@angular/common';
import { Component, OnDestroy, OnInit, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ChatComponent } from '@app/components/lobby-page/chat/chat.component';
import { PlayerAvatarComponent } from '@app/components/lobby-page/player-avatar/player-avatar.component';
import { NavBarComponent } from '@app/components/nav-bar/nav-bar.component';
import { DEFAULT_LOBBY_ID } from '@app/constants/app.constants';
import { ChatService } from '@app/services/chat/chat.service';
import { GameService } from '@app/services/game/game.service';
import { LobbyService } from '@app/services/lobby/lobby.service';
import { NavigationService } from '@app/services/navigation/navigation.service';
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
export class LobbyPageComponent implements OnInit, OnDestroy {
    private readonly gameService = inject(GameService);
    private readonly playerService = inject(PlayerService);
    private readonly lobbyService = inject(LobbyService);
    private readonly navigationService = inject(NavigationService);
    private hasHandledLeave = false;

    protected readonly currentPlayerId: string | null = this.playerService.getPlayer()?.id ?? null;
    protected readonly lobby$: Observable<GameInfo | null> = this.lobbyService.lobby$;

    public ngOnInit(): void {
        if (!this.playerService.getPlayer() || !this.lobbyService.getLobbyId()) {
            this.navigationService.goToJoinGame();
        }
    }

    public ngOnDestroy(): void {
        this.leaveGame();
    }

    private leaveGame(): void {
        if (this.hasHandledLeave) {
            return;
        }

        const player = this.playerService.getPlayer();
        const gameId = this.lobbyService.getLobbyId();

        if (!player || !gameId) {
            return;
        }

        this.hasHandledLeave = true;
        this.gameService.removePlayerFromGame(gameId, player.id).subscribe({
            next: () => this.finalizeLeave(),
            error: () => this.finalizeLeave(),
        });
    }

    private finalizeLeave(): void {
        this.playerService.reset();
        this.lobbyService.reset();
        this.navigationService.goToJoinGame();
    }
}
