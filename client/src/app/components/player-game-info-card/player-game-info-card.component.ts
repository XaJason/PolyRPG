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
    public readonly player = input.required<Player | null>();
    public readonly currentPlayerId = input.required<string | null>();

    protected readonly avatarIconSize = AVATAR_ICON_SIZE;

    protected readonly isHost = computed(() => {
        return this.player()?.isHost ?? false;
    });

    protected readonly isCurrentPlayer = computed(() => {
        return this.player()?.id === this.currentPlayerId();
    });

    protected readonly hasLeftGame = computed(() => {
        return this.player()?.state.hasLeftGame ?? false;
    });
}
