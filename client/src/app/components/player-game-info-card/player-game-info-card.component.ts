import { NgOptimizedImage } from '@angular/common';
import { Component, computed, inject, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { isDefensiveVirtualPlayerType, resolveVirtualPlayerTypeIndicator } from '@app/constants/virtual-player-ui.constants';
import { Team } from '@app/enums/team.enum';
import { PlayerService } from '@app/services/player/player.service';
import { Player } from '@common/interface/player.interface';

const AVATAR_ICON_SIZE = 96;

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
        return this.player().state.hasLeftGame ?? false;
    });

    protected readonly virtualPlayerTypeIndicator = computed(() => resolveVirtualPlayerTypeIndicator(this.player().virtualPlayerType));
    protected readonly isDefensiveVirtualPlayer = computed(
        () => this.player().isVirtual && isDefensiveVirtualPlayerType(this.player().virtualPlayerType),
    );
    protected readonly isAggressiveVirtualPlayer = computed(() => this.player().isVirtual && !this.isDefensiveVirtualPlayer());
}
