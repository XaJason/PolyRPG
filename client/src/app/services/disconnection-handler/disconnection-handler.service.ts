import { Injectable, OnDestroy, inject } from '@angular/core';
import { LobbyService } from '@app/services/lobby/lobby.service';
import { NavigationService } from '@app/services/navigation/navigation.service';
import { PlayerService } from '@app/services/player/player.service';
import { SocketService } from '@app/services/socket/socket.service';
import { Subscription } from 'rxjs';

@Injectable({
    providedIn: 'root',
})
export class DisconnectionHandlerService implements OnDestroy {
    private readonly socketService = inject(SocketService);
    private readonly playerService = inject(PlayerService);
    private readonly lobbyService = inject(LobbyService);
    private readonly navigationService = inject(NavigationService);

    private readonly subscription = new Subscription();
    private hasHandledCurrentDisconnect = false;

    public constructor() {
        this.subscription.add(
            this.socketService.isConnected$.subscribe((connected) => {
                if (connected) {
                    this.hasHandledCurrentDisconnect = false;
                    return;
                }

                if (!connected && this.playerService.getPlayer()) {
                    this.handleDisconnection();
                }
            }),
        );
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
