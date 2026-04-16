import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, DestroyRef, inject, input } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { buildLobbyErrorMessage, REMOVE_VIRTUAL_PLAYER_FALLBACK_ERROR_MESSAGE } from '@app/constants/lobby-page.constants';
import { resolveVirtualPlayerUiState } from '@app/constants/virtual-player-ui.constants';
import { GameService } from '@app/services/game/game.service';
import { LobbyService } from '@app/services/lobby/lobby.service';
import { NotificationService } from '@app/services/notification/notification.service';
import { PlayerService } from '@app/services/player/player.service';
import { Player } from '@common/interface/player.interface';

@Component({
    selector: 'app-player-avatar',
    templateUrl: './player-avatar.component.html',
    styleUrls: ['./player-avatar.component.scss'],
    imports: [MatIconModule],
})
export class PlayerAvatarComponent {
    private readonly destroyRef = inject(DestroyRef);
    private readonly playerService = inject(PlayerService);
    private readonly lobbyService = inject(LobbyService);
    private readonly gameService = inject(GameService);
    private readonly notificationService = inject(NotificationService);

    readonly player = input.required<Player>();

    protected readonly canKick = computed(
        () => this.playerService.isHost() && !this.player().isVirtual && this.player().id !== this.playerService.getPlayer()?.id,
    );
    protected readonly canRemoveVirtual = computed(() => this.playerService.isHost() && this.player().isVirtual);

    protected readonly isMe = computed(() => this.playerService.getPlayer()?.id === this.player().id);
    protected readonly virtualPlayerUiState = computed(() => {
        const player = this.player();
        return resolveVirtualPlayerUiState(player?.isVirtual ?? false, player?.virtualPlayerType);
    });
    protected readonly virtualPlayerTypeIndicator = computed(() => this.virtualPlayerUiState().indicator);
    protected readonly isDefensiveVirtualPlayer = computed(() => this.virtualPlayerUiState().isDefensiveVirtualPlayer);
    protected readonly isAggressiveVirtualPlayer = computed(() => this.virtualPlayerUiState().isAggressiveVirtualPlayer);

    protected avatarUrl = computed(() => {
        const avatarIndex = this.player().avatarIndex;
        return `assets/avatars/cropped/avatar${avatarIndex}.png`;
    });

    protected onKickClicked(): void {
        const lobbyId = this.lobbyService.getLobbyId();

        if (!this.canKick() || !lobbyId) return;

        this.gameService.kickHumanPlayer({ gameId: lobbyId, kickedPlayerId: this.player().id });
    }

    protected onRemoveVirtualClicked(): void {
        const lobbyId = this.lobbyService.getLobbyId();

        if (!this.canRemoveVirtual() || !lobbyId) return;

        this.gameService
            .removeVirtualPlayer(lobbyId, this.player().id)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                error: (error: HttpErrorResponse) => this.handleRemoveVirtualError(error),
            });
    }

    private handleRemoveVirtualError(error: HttpErrorResponse): void {
        const backendMessage = typeof error.error?.message === 'string' ? error.error.message : undefined;
        this.notificationService.show(buildLobbyErrorMessage(backendMessage ?? REMOVE_VIRTUAL_PLAYER_FALLBACK_ERROR_MESSAGE));
    }
}
