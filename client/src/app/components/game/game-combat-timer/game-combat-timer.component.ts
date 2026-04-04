import { Component, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { GameService } from '@app/services/game/game.service';

@Component({
    selector: 'app-game-combat-timer',
    imports: [MatIconModule],
    templateUrl: './game-combat-timer.component.html',
    styleUrl: './game-combat-timer.component.scss',
})
export class GameCombatTimerComponent {
    private readonly gameService = inject(GameService);

    protected readonly combatCountdown = this.gameService.getCombatCountdown();
}
