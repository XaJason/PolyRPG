import { Injectable, inject } from '@angular/core';
import { LobbyService } from '@app/services/lobby/lobby.service';
import { NavigationService } from '@app/services/navigation/navigation.service';
import { PlayerService } from '@app/services/player/player.service';
import { SocketService } from '@app/services/socket/socket.service';

@Injectable({
    providedIn: 'root',
})
export class SessionCleanupService {
    private readonly playerService = inject(PlayerService);
    private readonly lobbyService = inject(LobbyService);
    private readonly navigationService = inject(NavigationService);
    private readonly socketService = inject(SocketService);

    public cleanupAndGoToJoinGame(): void {
        this.playerService.reset();
        this.lobbyService.reset();
        this.socketService.disconnect();
        this.socketService.connect();
        this.navigationService.goToJoinGame();
    }

    public cleanupAndGoHome(): void {
        this.playerService.reset();
        this.lobbyService.reset();
        this.socketService.disconnect();
        this.socketService.connect();
        this.navigationService.goHome();
    }
}
