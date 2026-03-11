import { AsyncPipe } from '@angular/common';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { ChatComponent } from '@app/components/lobby-page/chat/chat.component';
import { PlayerAvatarComponent } from '@app/components/lobby-page/player-avatar/player-avatar.component';
import { NavBarComponent } from '@app/components/nav-bar/nav-bar.component';
import { DEFAULT_LOBBY_ID } from '@app/constants/app.constants';
import { NavBarButton } from '@app/interfaces/nav-bar-button.interface';
import { ChatService } from '@app/services/chat/chat.service';
import { GameService } from '@app/services/game/game.service';
import { LobbyLeaveService } from '@app/services/lobby-leave/lobby-leave.service';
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
        LobbyLeaveService,
    ],
})
export class LobbyPageComponent implements OnInit {
    private readonly gameService = inject(GameService);
    private readonly playerService = inject(PlayerService);
    private readonly lobbyService = inject(LobbyService);
    private readonly navigationService = inject(NavigationService);
    private readonly lobbyLeaveService = inject(LobbyLeaveService);
    private readonly destroyRef = inject(DestroyRef);

    protected readonly currentPlayerId: string | null = this.playerService.getPlayer()?.id ?? null;
    protected readonly lobby$: Observable<GameInfo | null> = this.lobbyService.lobby$;
    protected readonly homeButtonOverride: NavBarButton = {
        icon: 'home',
        action: () => this.lobbyLeaveService.leaveToHome(),
    };

    public ngOnInit(): void {
        if (!this.playerService.getPlayer() || !this.lobbyService.getLobbyId()) {
            this.navigationService.goToJoinGame();
            return;
        }

        this.gameService.onClosedGame$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((payload) => {
            this.lobbyLeaveService.leave(payload.reason);
        });
    }

    public ngOnInit(): void {
        if (!this.playerService.getPlayer() || !this.lobbyService.getLobbyId()) {
            this.navigationService.goToJoinGame();
        }

        this.gameService.onClosedGame$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((payload) => {
            this.hasHandledLeave = true;
            this.popupMessageService.showPopup(payload.reason);
            this.finalizeLeave();
        });
    }
}
