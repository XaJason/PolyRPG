import { DestroyRef, Injectable, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { RoutePath } from '@app/enums/routes.enum';
import { PlayerService } from '@app/services/player/player.service';
import { PopupMessageService } from '@app/services/popup-message/popup-message.service';
import { SessionCleanupService } from '@app/services/session-cleanup/session-cleanup.service';
import { SocketService } from '@app/services/socket/socket.service';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { ClosedGameRoomPayload } from '@common/interface/socket-emit-payloads.interface';

const DISCONNECT_CLEANUP_DELAY_MS = 200;
const POST_NAVIGATION_POPUP_DELAY_MS = 0;

@Injectable({
    providedIn: 'root',
})
export class DisconnectionHandlerService {
    private readonly socketService = inject(SocketService);
    private readonly playerService = inject(PlayerService);
    private readonly popupMessageService = inject(PopupMessageService);
    private readonly sessionCleanupService = inject(SessionCleanupService);
    private readonly router = inject(Router);
    private readonly destroyRef = inject(DestroyRef);

    private hasHandledCurrentDisconnect = false;
    private cleanupTimeout: ReturnType<typeof setTimeout> | null = null;

    public constructor() {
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

    private clearCleanupTimeout(): void {
        if (this.cleanupTimeout) {
            clearTimeout(this.cleanupTimeout);
            this.cleanupTimeout = null;
        }
    }
}
