import { Injectable, inject } from '@angular/core';
import { GameService } from '@app/services/game/game.service';
import { LobbyService } from '@app/services/lobby/lobby.service';
import { PlayerService } from '@app/services/player/player.service';
import { PopupMessageService } from '@app/services/popup-message/popup-message.service';
import { SessionCleanupService } from '@app/services/session-cleanup/session-cleanup.service';

type LeaveDestination = 'join' | 'home';

@Injectable()
export class LobbyLeaveService {
    private readonly gameService = inject(GameService);
    private readonly playerService = inject(PlayerService);
    private readonly lobbyService = inject(LobbyService);
    private readonly popupMessageService = inject(PopupMessageService);
    private readonly sessionCleanupService = inject(SessionCleanupService);
    private hasHandledLeave = false;

    public leave(reason?: string): void {
        this.leaveWithDestination('join', reason);
    }

    public leaveToHome(): void {
        this.leaveWithDestination('home');
    }

    private leaveWithDestination(destination: LeaveDestination, reason?: string): void {
        if (this.hasHandledLeave) {
            return;
        }

        if (reason) {
            this.hasHandledLeave = true;
            this.popupMessageService.showPopup(reason);
            this.finalizeLeave(destination);
            return;
        }

        this.leaveWithoutReason(destination);
    }

    private leaveWithoutReason(destination: LeaveDestination): void {
        const player = this.playerService.getPlayer();
        const gameId = this.lobbyService.getLobbyId();
        const hostId = this.lobbyService.getHostId();

        if (!player || !gameId || !hostId) {
            this.hasHandledLeave = true;
            this.finalizeLeave(destination);
            return;
        }

        this.hasHandledLeave = true;
        if (player.id === hostId) {
            this.gameService.deleteGame(gameId).subscribe({
                next: () => this.finalizeLeave(destination),
                error: () => this.finalizeLeave(destination),
            });
            return;
        }

        this.gameService.removePlayerFromGame(gameId, player.id).subscribe({
            next: () => this.finalizeLeave(destination),
            error: () => this.finalizeLeave(destination),
        });
    }

    private finalizeLeave(destination: LeaveDestination): void {
        if (destination === 'home') {
            this.sessionCleanupService.cleanupAndGoHome();
            return;
        }

        this.sessionCleanupService.cleanupAndGoToJoinGame();
    }
}
