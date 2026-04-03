import { HttpErrorResponse } from '@angular/common/http';
import { Component, computed, DestroyRef, inject, input } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatIconModule } from '@angular/material/icon';
import { REMOVE_VIRTUAL_PLAYER_FALLBACK_ERROR_MESSAGE } from '@app/constants/lobby-page.constants';
import { GameService } from '@app/services/game/game.service';
import { LobbyService } from '@app/services/lobby/lobby.service';
import { PlayerService } from '@app/services/player/player.service';
import { PopupMessageService } from '@app/services/popup-message/popup-message.service';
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
    private readonly popupMessageService = inject(PopupMessageService);

    readonly player = input.required<Player>();

    protected readonly canKick = computed(
        () => this.playerService.isHost() && !this.player().isVirtual && this.player().id !== this.playerService.getPlayer()?.id,
    );
    protected readonly canRemoveVirtual = computed(() => this.playerService.isHost() && this.player().isVirtual);

    protected readonly isMe = computed(() => this.playerService.getPlayer()?.id === this.player().id);

    protected avatarUrl = computed(() => {
        const avatarIndex = this.player().avatarIndex;
        return `assets/avatars/cropped/avatar${avatarIndex}.png`;
    });

    protected onKickClicked(): void {
        const lobbyId = this.lobbyService.getLobbyId();

        if (!this.canKick() || !lobbyId) return;

        this.gameService.kickPlayer({ gameId: lobbyId, kickedPlayerId: this.player().id });
    }

    protected onRemoveVirtualClicked(): void {
        const lobbyId = this.lobbyService.getLobbyId();

        if (!this.canRemoveVirtual() || !lobbyId) return;

        this.gameService
            .removePlayerFromGame(lobbyId, this.player().id)
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe({
                error: (error: HttpErrorResponse) => this.handleRemoveVirtualError(error),
            });
    }

    private handleRemoveVirtualError(error: HttpErrorResponse): void {
        const backendMessage = typeof error.error?.message === 'string' ? error.error.message : undefined;
        this.popupMessageService.showPopup(backendMessage ?? REMOVE_VIRTUAL_PLAYER_FALLBACK_ERROR_MESSAGE);
    }
}
