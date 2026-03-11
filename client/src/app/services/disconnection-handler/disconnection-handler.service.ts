import { Injectable, OnDestroy, inject } from '@angular/core';
import { Router } from '@angular/router';
import { RoutePath } from '@app/enums/routes.enum';
import { PlayerService } from '@app/services/player/player.service';
import { SessionCleanupService } from '@app/services/session-cleanup/session-cleanup.service';
import { SocketService } from '@app/services/socket/socket.service';
import { Subscription } from 'rxjs';

const DISCONNECT_CLEANUP_DELAY_MS = 200;

@Injectable({
    providedIn: 'root',
})
export class DisconnectionHandlerService implements OnDestroy {
    private readonly socketService = inject(SocketService);
    private readonly playerService = inject(PlayerService);
    private readonly sessionCleanupService = inject(SessionCleanupService);
    private readonly router = inject(Router);

    private readonly subscription = new Subscription();
    private hasHandledCurrentDisconnect = false;
    private cleanupTimeout: ReturnType<typeof setTimeout> | null = null;

    public constructor() {
        this.subscription.add(
            this.socketService.isConnected$.subscribe((connected) => {
                if (connected) {
                    this.hasHandledCurrentDisconnect = false;
                    this.clearCleanupTimeout();
                    return;
                }

                if (this.playerService.getPlayer() || this.isOnLobbyRoute()) {
                    this.handleDisconnection();
                }
            }),
        );
    }

    private isOnLobbyRoute(): boolean {
        return this.router.url.includes(`/${RoutePath.Lobby}`);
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

    public ngOnDestroy(): void {
        this.clearCleanupTimeout();
        this.subscription.unsubscribe();
    }
}

@Injectable({
    providedIn: 'root',
})
export class DisconnectionHandlerService implements OnDestroy {
    private readonly socketService = inject(SocketService);
    private readonly playerService = inject(PlayerService);
    private readonly lobbyService = inject(LobbyService);
    private readonly navigationService = inject(NavigationService);
    private readonly router = inject(Router);

    private readonly subscription = new Subscription();
    private hasHandledCurrentDisconnect = false;

    public constructor() {
        this.subscription.add(
            this.socketService.isConnected$.subscribe((connected) => {
                if (connected) {
                    this.hasHandledCurrentDisconnect = false;
                    return;
                }

                if (!connected && (this.playerService.getPlayer() || this.isOnLobbyRoute())) {
                    this.handleDisconnection();
                }
            }),
        );
    }

    private isOnLobbyRoute(): boolean {
        return this.router.url.includes(`/${RoutePath.Lobby}`);
    }

    private handleDisconnection(): void {
        if (this.hasHandledCurrentDisconnect) {
            return;
        }

        this.hasHandledCurrentDisconnect = true;
        this.playerService.reset();
        this.lobbyService.reset();
        this.navigationService.goToJoinGame();
    }

    public ngOnDestroy(): void {
        this.subscription.unsubscribe();
    }
}
