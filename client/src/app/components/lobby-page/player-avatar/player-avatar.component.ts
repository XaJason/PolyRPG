import { Component, computed, inject, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { GameService } from '@app/services/game/game.service';
import { LobbyService } from '@app/services/lobby/lobby.service';
import { PlayerService } from '@app/services/player/player.service';
import { Player } from '@common/interface/player.interface';

@Component({
    selector: 'app-player-avatar',
    templateUrl: './player-avatar.component.html',
    styleUrls: ['./player-avatar.component.scss'],
    imports: [MatIconModule],
})
export class PlayerAvatarComponent {
    private readonly playerService = inject(PlayerService);
    private readonly lobbyService = inject(LobbyService);
    private readonly gameService = inject(GameService);

    readonly player = input.required<Player>();

    protected readonly canKick = computed(() => this.playerService.isHost() && this.player().id !== this.playerService.getPlayer()?.id);

    protected readonly isMe = computed(() => this.playerService.getPlayer()?.id === this.player().id);

    protected avatarUrl = computed(() => {
        const avatarIndex = this.player().avatarIndex;
        return `assets/avatars/cropped/avatar${avatarIndex}.png`;
    });

    protected onKickClicked(): void {
        const lobbyId = this.lobbyService.getLobbyId();

        if (!this.canKick || !lobbyId) return;

        this.gameService.kickPlayer({ gameId: lobbyId, kickedPlayerId: this.player().id });
    }
}
