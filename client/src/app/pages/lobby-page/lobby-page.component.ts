import { AsyncPipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { ChatComponent } from '@app/components/lobby-page/chat/chat.component';
import { PlayerAvatarComponent } from '@app/components/lobby-page/player-avatar/player-avatar.component';
import { NavBarComponent } from '@app/components/nav-bar/nav-bar.component';
import { DEFAULT_LOBBY_ID } from '@app/constants/app.constants';
import { LOBBY_NOT_FOUND_MESSAGE, START_GAME_ERROR_MESSAGE } from '@app/constants/lobby-page.constants';
import { NavBarButton } from '@app/interfaces/nav-bar-button.interface';
import { ChatService } from '@app/services/chat/chat.service';
import { GameService } from '@app/services/game/game.service';
import { LobbyLeaveService } from '@app/services/lobby-leave/lobby-leave.service';
import { LobbyService } from '@app/services/lobby/lobby.service';
import { NavigationService } from '@app/services/navigation/navigation.service';
import { PlayerService } from '@app/services/player/player.service';
import { PopupMessageService } from '@app/services/popup-message/popup-message.service';
import { GAME_ID } from '@app/tokens';
import { GameInfo } from '@common/interface/game.interface';
import { Observable } from 'rxjs';

const PLAYER_KICKED_MESSAGE = "Vous avez ete expulse du jeu par l'hote";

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
    private readonly destroyRef = inject(DestroyRef);
    private readonly gameService = inject(GameService);
    private readonly lobbyService = inject(LobbyService);
    private readonly navigationService = inject(NavigationService);
    private readonly playerService = inject(PlayerService);
    private readonly popupMessageService = inject(PopupMessageService);
    private readonly lobbyLeaveService = inject(LobbyLeaveService);

    protected readonly lobby$: Observable<GameInfo | null> = this.lobbyService.lobby$;
    protected readonly homeButtonOverride: NavBarButton = {
        icon: 'home',
        action: () => this.lobbyLeaveService.leaveToHome(),
    };

    protected get currentPlayerId(): string | null {
        return this.playerService.getPlayer()?.id ?? null;
    }

    protected get isHost(): boolean {
        const currentPlayer = this.lobbyService.lobby?.players.find((player) => player.id === this.currentPlayerId);
        return currentPlayer?.isHost ?? this.playerService.getPlayer()?.isHost ?? false;
    }

    protected get navbarButtons(): NavBarButton[] {
        const lobby = this.lobbyService.lobby;
        if (!this.isHost || !lobby) {
            return [];
        }

        return [
            {
                icon: 'play_arrow',
                label: 'Commencer',
                disabled: lobby.players.length < 2 || lobby.isStarted,
                action: () => this.startGame(lobby.id),
            },
        ];
    }

    public ngOnInit(): void {
        if (!this.playerService.getPlayer() || !this.lobbyService.getLobbyId()) {
            this.navigationService.goToJoinGame();
            return;
        }

        this.gameService.onGameStateChanged$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(({ game }) => {
            if (this.currentPlayerId && !game.players.some((player) => player.id === this.currentPlayerId)) {
                this.lobbyLeaveService.leaveToHome(PLAYER_KICKED_MESSAGE);
                return;
            }
            this.lobbyService.updateLobby(game);
        });

        this.gameService.onLobbyNotification$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(({ message }) => {
            this.popupMessageService.showPopup(message);
        });

        this.gameService.onClosedGame$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(({ reason }) => {
            this.lobbyLeaveService.leaveToHome(reason);
        });
    }

    protected startGame(gameId: string): void {
        this.gameService.startGame(gameId).subscribe({
            error: (error: HttpErrorResponse) => {
                this.popupMessageService.showPopup(error.error?.message ?? START_GAME_ERROR_MESSAGE);
            },
        });
    }

    protected excludePlayer(playerId: string): void {
        const gameId = this.lobbyService.getLobbyId();
        if (!gameId) {
            this.popupMessageService.showPopup(LOBBY_NOT_FOUND_MESSAGE);
            return;
        }

        this.gameService.kickPlayer({ gameId, kickedPlayerId: playerId });
    }
}
