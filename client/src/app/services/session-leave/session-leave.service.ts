import { Injectable, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { timer } from 'rxjs';
import { PopupMessageService } from '@app/services/popup-message/popup-message.service';
import { SessionCleanupService } from '@app/services/session-cleanup/session-cleanup.service';
import { SocketService } from '@app/services/socket/socket.service';

type LeaveDestination = 'join' | 'home';
const POST_NAVIGATION_POPUP_DELAY_MS = 0;

@Injectable({
    providedIn: 'root',
})
export class SessionLeaveService {
    private readonly socketService = inject(SocketService);
    private readonly popupMessageService = inject(PopupMessageService);
    private readonly sessionCleanupService = inject(SessionCleanupService);
    private hasHandledLeave = false;

    constructor() {
        const isConnected$ = this.socketService.isConnected$;
        isConnected$.pipe(takeUntilDestroyed()).subscribe((connected) => {
            if (connected) {
                this.hasHandledLeave = false;
            }
        });
    }

    leave(reason?: string): void {
        this.leaveWithDestination('join', reason);
    }

    leaveToHome(reason?: string): void {
        this.leaveWithDestination('home', reason);
    }

    private leaveWithDestination(destination: LeaveDestination, reason?: string): void {
        if (this.hasHandledLeave) {
            return;
        }

        this.hasHandledLeave = true;

        if (reason) {
            this.finalizeLeave(destination);
            timer(POST_NAVIGATION_POPUP_DELAY_MS).subscribe(() => this.popupMessageService.showPopup(reason));
        } else {
            this.socketService.disconnect();
            this.finalizeLeave(destination);
        }
    }

    private finalizeLeave(destination: LeaveDestination): void {
        if (destination === 'home') {
            this.sessionCleanupService.cleanupAndGoHome();
            return;
        }

        this.sessionCleanupService.cleanupAndGoToJoinGame();
    }
}
