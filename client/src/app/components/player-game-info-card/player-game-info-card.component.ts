import { NgOptimizedImage } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { AVATAR_ICON_SIZE } from '@app/constants/game.constants';
import { resolveVirtualPlayerUiState } from '@app/constants/virtual-player-ui.constants';
import { Team } from '@app/enums/team.enum';
import { PlayerService } from '@app/services/player/player.service';
import { Player } from '@common/interface/player.interface';

@Component({
    selector: 'app-player-game-info-card',
    imports: [NgOptimizedImage, MatIconModule],
    templateUrl: './player-game-info-card.component.html',
    styleUrl: './player-game-info-card.component.scss',
})
export class PlayerGameInfoCardComponent {
    private readonly playerService = inject(PlayerService);

    readonly player = input.required<Player>();
    readonly currentPlayerId = input<string | null>(null);
    readonly isCurrentTurnPlayable = input(true);
    readonly displayPlayerHealth = input(false);

    protected readonly avatarIconSize = AVATAR_ICON_SIZE;

    protected readonly teamEnum = Team;

    protected readonly isHost = computed(() => {
        return this.player().isHost;
    });

    protected readonly isMe = computed(() => this.playerService.getPlayer()?.id === this.player().id);

    protected readonly isCurrentPlayer = computed(() => {
        return this.isCurrentTurnPlayable() && this.player().id === this.currentPlayerId();
    });

    protected readonly hasLeftGame = computed(() => {
        const player = this.player();
        return player?.state.hasLeftGame ?? false;
    });

    protected readonly virtualPlayerUiState = computed(() => {
        const player = this.player();
        return resolveVirtualPlayerUiState(player?.isVirtual ?? false, player?.virtualPlayerType);
    });
    protected readonly virtualPlayerTypeIndicator = computed(() => this.virtualPlayerUiState().indicator);
    protected readonly isDefensiveVirtualPlayer = computed(() => this.virtualPlayerUiState().isDefensiveVirtualPlayer);
    protected readonly isAggressiveVirtualPlayer = computed(() => this.virtualPlayerUiState().isAggressiveVirtualPlayer);
}
