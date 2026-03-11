import { Injectable, inject } from '@angular/core';
import { LobbyService } from '@app/services/lobby/lobby.service';
import { NavigationService } from '@app/services/navigation/navigation.service';
import { PlayerService } from '@app/services/player/player.service';

@Injectable({
    providedIn: 'root',
})
export class SessionCleanupService {
    private readonly playerService = inject(PlayerService);
    private readonly lobbyService = inject(LobbyService);
    private readonly navigationService = inject(NavigationService);

    public cleanupAndGoToJoinGame(): void {
        this.playerService.reset();
        this.lobbyService.reset();
        this.navigationService.goToJoinGame();
    }

    public cleanupAndGoHome(): void {
        this.playerService.reset();
        this.lobbyService.reset();
        this.navigationService.goHome();
    }
}
