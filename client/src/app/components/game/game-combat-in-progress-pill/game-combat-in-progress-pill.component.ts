import { Component, computed, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { GameService } from '@app/services/game/game.service';
import { PlayerService } from '@app/services/player/player.service';

@Component({
    selector: 'app-game-combat-in-progress-pill',
    imports: [MatIconModule],
    templateUrl: './game-combat-in-progress-pill.component.html',
    styleUrl: './game-combat-in-progress-pill.component.scss',
})
export class GameCombatInProgressPillComponent {
    private readonly playerService = inject(PlayerService);
    private readonly gameService = inject(GameService);

    protected readonly isCombatInProgress = computed(() => {
        return this.gameService.getPlayersInCombat()() !== null && this.gameService.getCombatCountdown()() !== -1;
    });

    protected readonly isSelfInCombat = computed(() => {
        return this.gameService
            .getPlayersInCombat()()
            ?.some((player) => player.id === this.playerService.getPlayer()?.id);
    });

    protected readonly combatCountdown = this.gameService.getCombatCountdown();
}
