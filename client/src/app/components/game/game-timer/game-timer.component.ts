import { Component, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { GameService } from '@app/services/game/game.service';

@Component({
    selector: 'app-game-timer',
    imports: [MatIconModule],
    templateUrl: './game-timer.component.html',
    styleUrl: './game-timer.component.scss',
})
export class GameTimerComponent {
    private readonly gameService = inject(GameService);

    protected readonly count = this.gameService.getCountdown();
}
