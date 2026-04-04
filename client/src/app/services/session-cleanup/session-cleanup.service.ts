import { Injectable, inject } from '@angular/core';
import { ChatService } from '@app/services/chat/chat.service';
import { LogsService } from '@app/services/game-logs/logs.service';
import { LobbyService } from '@app/services/lobby/lobby.service';
import { NavigationService } from '@app/services/navigation/navigation.service';
import { PlayerService } from '@app/services/player/player.service';
import { SocketService } from '@app/services/socket/socket.service';

@Injectable({
    providedIn: 'root',
})
export class SessionCleanupService {
    private readonly chatService = inject(ChatService);
    private readonly logsService = inject(LogsService);
    private readonly playerService = inject(PlayerService);
    private readonly lobbyService = inject(LobbyService);
    private readonly navigationService = inject(NavigationService);
    private readonly socketService = inject(SocketService);

    cleanupAndGoToJoinGame(): void {
        this.resetSession();
        this.navigationService.goToJoinGame();
    }

    cleanupAndGoHome(): void {
        this.resetSession();
        this.navigationService.goHome();
    }

    private resetSession(): void {
        this.chatService.reset();
        this.logsService.reset();
        this.playerService.reset();
        this.lobbyService.reset();
        this.socketService.disconnect();
        this.socketService.connect();
    }
}
