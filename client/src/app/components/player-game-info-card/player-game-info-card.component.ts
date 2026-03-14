import { NgOptimizedImage } from '@angular/common';
import { Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { Player } from '@common/interface/player.interface';

const AVATAR_ICON_SIZE = 96;

@Component({
    selector: 'app-player-game-info-card',
    imports: [NgOptimizedImage, MatIconModule],
    templateUrl: './player-game-info-card.component.html',
    styleUrl: './player-game-info-card.component.scss',
})
export class PlayerGameInfoCardComponent {
    public readonly player = input.required<Player>();
    public readonly currentPlayerId = input<string | null>(null);
    public readonly isCurrentTurnPlayable = input(true);

    protected readonly avatarIconSize = AVATAR_ICON_SIZE;

    protected readonly isHost = computed(() => {
        return this.player().isHost;
    });

    protected readonly isCurrentPlayer = computed(() => {
        return this.isCurrentTurnPlayable() && this.player().id === this.currentPlayerId();
    });

    protected readonly hasLeftGame = computed(() => {
        return this.player().state.hasLeftGame ?? false;
    });
}
