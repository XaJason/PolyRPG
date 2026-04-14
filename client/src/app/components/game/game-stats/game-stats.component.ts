import { NgOptimizedImage } from '@angular/common';
import { Component, computed, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { PlayerStatEntryComponent } from '@app/components/player-stat-entry/player-stat-entry.component';
import { AVATAR_ICON_SIZE } from '@app/constants/game.constants';
import { Team } from '@app/enums/team.enum';
import { GameService } from '@app/services/game/game.service';
import { PlayerService } from '@app/services/player/player.service';

@Component({
    selector: 'app-game-stats',
    imports: [PlayerStatEntryComponent, NgOptimizedImage, MatIconModule],
    templateUrl: './game-stats.component.html',
    styleUrl: './game-stats.component.scss',
})
export class GameStatsComponent {
    private readonly gameService = inject(GameService);
    private readonly playerService = inject(PlayerService);

    protected readonly avatarIconSize = AVATAR_ICON_SIZE;

    protected readonly teamEnum = Team;

    protected readonly game = this.gameService.getGame();

    protected readonly selfPlayer = computed(() => {
        const game = this.game();
        const self = this.playerService.getPlayer();
        if (!game || !self) return null;
        return game.players.find((p) => p.id === self.id) ?? null;
    });
}
