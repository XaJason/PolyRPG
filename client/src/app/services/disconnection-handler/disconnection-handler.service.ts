import { DestroyRef, Injectable, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { RoutePath } from '@app/enums/routes.enum';
import { LobbyService } from '@app/services/lobby/lobby.service';
import { PlayerService } from '@app/services/player/player.service';
import { PopupMessageService } from '@app/services/popup-message/popup-message.service';
import { SessionCleanupService } from '@app/services/session-cleanup/session-cleanup.service';
import { SocketService } from '@app/services/socket/socket.service';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { ClosedGameRoomPayload } from '@common/interface/socket-emit-payloads.interface';

const DISCONNECT_CLEANUP_DELAY_MS = 200;
const POST_NAVIGATION_POPUP_DELAY_MS = 0;
const REFRESH_GIVE_UP_REASON_STORAGE_KEY = 'refreshGiveUpReason';
const REFRESH_GIVE_UP_MESSAGE = 'Vous avez abandonné la partie';

@Injectable({
    providedIn: 'root',
})
export class DisconnectionHandlerService {
    private readonly socketService = inject(SocketService);
    private readonly lobbyService = inject(LobbyService);
    private readonly playerService = inject(PlayerService);
    private readonly popupMessageService = inject(PopupMessageService);
    private readonly sessionCleanupService = inject(SessionCleanupService);
    private readonly router = inject(Router);
    private readonly destroyRef = inject(DestroyRef);

    private hasHandledCurrentDisconnect = false;
    private cleanupTimeout: ReturnType<typeof setTimeout> | null = null;
    private readonly handleBeforeUnload = (): void => {
        if (!this.shouldTreatRefreshAsGiveUp()) {
            return;
        }

        sessionStorage.setItem(REFRESH_GIVE_UP_REASON_STORAGE_KEY, REFRESH_GIVE_UP_MESSAGE);
        this.socketService.disconnect();
    };

    public constructor() {
        this.consumeStoredRefreshGiveUpReason();
        window.addEventListener('beforeunload', this.handleBeforeUnload);

        this.socketService.on<ClosedGameRoomPayload>(SocketEvents.ClosedGameRoom, ({ reason }) => {
            this.handleClosedGame(reason);
        });

        this.socketService.isConnected$.pipe(takeUntilDestroyed()).subscribe((connected) => {
            if (connected) {
                this.hasHandledCurrentDisconnect = false;
                this.clearCleanupTimeout();
                return;
            }

            if (this.playerService.getPlayer() || this.isOnLobbyRoute()) {
                this.handleDisconnection();
            }
        });
        this.destroyRef.onDestroy(() => {
            this.clearCleanupTimeout();
            window.removeEventListener('beforeunload', this.handleBeforeUnload);
        });
    }

    private isOnLobbyRoute(): boolean {
        return this.router.url.includes(`/${RoutePath.Lobby}`);
    }

    private isOnPlayerCreationRoute(): boolean {
        return this.router.url.includes(`/${RoutePath.Player}`);
    }

    private handleClosedGame(reason: string): void {
        if (this.hasHandledCurrentDisconnect || !this.playerService.getPlayer() || this.isOnLobbyRoute() || this.isOnPlayerCreationRoute()) {
            return;
        }

        this.hasHandledCurrentDisconnect = true;
        this.clearCleanupTimeout();
        this.sessionCleanupService.cleanupAndGoHome();
        setTimeout(() => this.popupMessageService.showPopup(reason), POST_NAVIGATION_POPUP_DELAY_MS);
    }

    private handleDisconnection(): void {
        if (this.hasHandledCurrentDisconnect) {
            return;
        }

        this.clearCleanupTimeout();

        // ClosedGameRoom can be emitted right before server-forced disconnect.
        // Delay fallback cleanup slightly so reasoned leave flow can display its popup.
        this.cleanupTimeout = setTimeout(() => {
            if (this.hasHandledCurrentDisconnect || !this.isOnLobbyRoute()) {
                return;
            }

            this.hasHandledCurrentDisconnect = true;
            this.sessionCleanupService.cleanupAndGoToJoinGame();
        }, DISCONNECT_CLEANUP_DELAY_MS);
    }

    private consumeStoredRefreshGiveUpReason(): void {
        const reason = sessionStorage.getItem(REFRESH_GIVE_UP_REASON_STORAGE_KEY);
        if (!reason) {
            return;
        }

        sessionStorage.removeItem(REFRESH_GIVE_UP_REASON_STORAGE_KEY);
        this.hasHandledCurrentDisconnect = true;
        this.sessionCleanupService.cleanupAndGoHome();
        setTimeout(() => this.popupMessageService.showPopup(reason), POST_NAVIGATION_POPUP_DELAY_MS);
    }

    private shouldTreatRefreshAsGiveUp(): boolean {
        return this.isOnLobbyRoute() && !!this.playerService.getPlayer() && this.lobbyService.lobby?.isStarted === true;
    }

    private clearCleanupTimeout(): void {
        if (this.cleanupTimeout) {
            clearTimeout(this.cleanupTimeout);
            this.cleanupTimeout = null;
        }
    }
}
