import { DestroyRef, Injectable, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { buildLobbyMessage } from '@app/constants/lobby-page.constants';
import { RoutePath } from '@app/enums/routes.enum';
import { LobbyService } from '@app/services/lobby/lobby.service';
import { PlayerService } from '@app/services/player/player.service';
import { SessionCleanupService } from '@app/services/session-cleanup/session-cleanup.service';
import { SessionLeaveService } from '@app/services/session-leave/session-leave.service';
import { SocketService } from '@app/services/socket/socket.service';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { ClosedGameRoomPayload } from '@common/interface/socket-emit-payloads.interface';
import { Subscription, timer } from 'rxjs';

const DISCONNECTION_HANDLER_CONFIG = {
    cleanupDelayMs: 200,
    refreshGiveUpReasonStorageKey: 'refreshGiveUpReason.',
    refreshGiveUpMessage: 'Vous avez abandonné la partie.',
} as const;

@Injectable({
    providedIn: 'root',
})
export class DisconnectionHandlerService {
    private readonly socketService = inject(SocketService);
    private readonly lobbyService = inject(LobbyService);
    private readonly playerService = inject(PlayerService);
    private readonly sessionCleanupService = inject(SessionCleanupService);
    private readonly sessionLeaveService: SessionLeaveService = inject(SessionLeaveService);
    private readonly router = inject(Router);
    private readonly destroyRef = inject(DestroyRef);

    private hasHandledCurrentDisconnect = false;
    private cleanupTimeout: Subscription | null = null;
    private readonly handleBeforeUnload = (): void => {
        if (!this.shouldTreatRefreshAsGiveUp()) {
            return;
        }

        sessionStorage.setItem(DISCONNECTION_HANDLER_CONFIG.refreshGiveUpReasonStorageKey, DISCONNECTION_HANDLER_CONFIG.refreshGiveUpMessage);
        this.socketService.disconnect();
    };

    constructor() {
        this.consumeStoredRefreshGiveUpReason();
        window.addEventListener('beforeunload', this.handleBeforeUnload);

        this.socketService.on<ClosedGameRoomPayload>(SocketEvents.ClosedGameRoom, ({ reason }) => {
            this.handleClosedGame(reason);
        });

        const isConnected$ = this.socketService.isConnected$;
        isConnected$.pipe(takeUntilDestroyed()).subscribe((connected) => {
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
        const hasNoPlayer = !this.playerService.getPlayer();
        const isOutsideRunningGameRoute = this.isOnLobbyRoute() || this.isOnPlayerCreationRoute();

        if (this.hasHandledCurrentDisconnect || hasNoPlayer || isOutsideRunningGameRoute) {
            return;
        }

        this.hasHandledCurrentDisconnect = true;
        this.clearCleanupTimeout();
        this.sessionLeaveService.leaveToHome(buildLobbyMessage(reason));
    }

    private handleDisconnection(): void {
        if (this.hasHandledCurrentDisconnect) {
            return;
        }

        this.clearCleanupTimeout();

        // ClosedGameRoom can be emitted right before server-forced disconnect.
        // Delay fallback cleanup slightly so reasoned leave flow can display its popup.
        this.cleanupTimeout = timer(DISCONNECTION_HANDLER_CONFIG.cleanupDelayMs).subscribe(() => {
            if (this.hasHandledCurrentDisconnect || !this.isOnLobbyRoute()) {
                return;
            }

            this.hasHandledCurrentDisconnect = true;
            this.sessionCleanupService.cleanupAndGoToJoinGame();
        });
    }

    private consumeStoredRefreshGiveUpReason(): void {
        const reason = sessionStorage.getItem(DISCONNECTION_HANDLER_CONFIG.refreshGiveUpReasonStorageKey);
        if (!reason) {
            return;
        }

        sessionStorage.removeItem(DISCONNECTION_HANDLER_CONFIG.refreshGiveUpReasonStorageKey);
        this.hasHandledCurrentDisconnect = true;
        this.sessionLeaveService.leaveToHome({ title: 'ABANDON', description: reason });
    }

    private shouldTreatRefreshAsGiveUp(): boolean {
        return this.isOnLobbyRoute() && !!this.playerService.getPlayer() && !!this.lobbyService.lobby?.isStarted;
    }

    private clearCleanupTimeout(): void {
        if (this.cleanupTimeout) {
            this.cleanupTimeout.unsubscribe();
            this.cleanupTimeout = null;
        }
    }
}
