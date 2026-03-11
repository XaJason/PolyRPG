import { Injectable, inject } from '@angular/core';
import { PopupMessageService } from '@app/services/popup-message/popup-message.service';
import { SessionCleanupService } from '@app/services/session-cleanup/session-cleanup.service';
import { SocketService } from '@app/services/socket/socket.service';

type LeaveDestination = 'join' | 'home';

@Injectable()
export class LobbyLeaveService {
    private readonly socketService = inject(SocketService);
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

        this.hasHandledLeave = true;

        if (reason) {
            this.popupMessageService.showPopup(reason);
        } else {
            this.socketService.disconnect();
        }

        this.finalizeLeave(destination);
    }

    private finalizeLeave(destination: LeaveDestination): void {
        if (destination === 'home') {
            this.sessionCleanupService.cleanupAndGoHome();
            return;
        }

        this.sessionCleanupService.cleanupAndGoToJoinGame();
    }
}
