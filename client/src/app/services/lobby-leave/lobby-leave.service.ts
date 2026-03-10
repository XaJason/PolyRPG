import { Injectable, inject } from '@angular/core';
import { GameService } from '@app/services/game/game.service';
import { LobbyService } from '@app/services/lobby/lobby.service';
import { PlayerService } from '@app/services/player/player.service';
import { PopupMessageService } from '@app/services/popup-message/popup-message.service';
import { SessionCleanupService } from '@app/services/session-cleanup/session-cleanup.service';
import { environment } from '@env/environment';

@Injectable()
export class LobbyLeaveService {
    private readonly gameService = inject(GameService);
    private readonly playerService = inject(PlayerService);
    private readonly lobbyService = inject(LobbyService);
    private readonly popupMessageService = inject(PopupMessageService);
    private readonly sessionCleanupService = inject(SessionCleanupService);
    private hasHandledLeave = false;

    public leave(reason?: string): void {
        if (this.hasHandledLeave) {
            return;
        }

        if (reason) {
            this.hasHandledLeave = true;
            this.popupMessageService.showPopup(reason);
            this.finalizeLeave();
            return;
        }

        const player = this.playerService.getPlayer();
        const gameId = this.lobbyService.getLobbyId();
        const hostId = this.lobbyService.getHostId();

        if (!player || !gameId || !hostId) {
            return;
        }

        this.hasHandledLeave = true;
        if (player.id === hostId) {
            this.lobbyService.kickAllPlayersAndDeleteGame().subscribe({
                next: () => this.finalizeLeave(),
                error: () => this.finalizeLeave(),
            });
            return;
        }

        this.gameService.removePlayerFromGame(gameId, player.id).subscribe({
            next: () => this.finalizeLeave(),
            error: () => this.finalizeLeave(),
        });
    }

    public leaveOnDestroy(): void {
        if (this.hasHandledLeave) return;

        const player = this.playerService.getPlayer();
        const gameId = this.lobbyService.getLobbyId();
        const hostId = this.lobbyService.getHostId();

        if (!player || !gameId || !hostId) return;

        this.hasHandledLeave = true;

        const gameApiUrl = `${environment.serverUrl}/game`;
        if (player.id === hostId) {
            fetch(`${gameApiUrl}/${gameId}`, { method: 'DELETE', keepalive: true });
        } else {
            fetch(`${gameApiUrl}/${gameId}/player/${player.id}`, { method: 'DELETE', keepalive: true });
        }

        this.playerService.reset();
        this.lobbyService.reset();
    }

    private finalizeLeave(): void {
        this.sessionCleanupService.cleanupAndRedirect();
    }
}
