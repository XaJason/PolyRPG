import { Component, computed, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { GameCombatInProgressPillComponent } from '@app/components/game/game-combat-in-progress-pill/game-combat-in-progress-pill.component';
import { NavBarComponent } from '@app/components/nav-bar/nav-bar.component';
import { GameService } from '@app/services/game/game.service';
import { SessionLeaveService } from '@app/services/session-leave/session-leave.service';

@Component({
    selector: 'app-game-nav-bar',
    templateUrl: './game-nav-bar.component.html',
    styleUrl: './game-nav-bar.component.scss',
    imports: [MatIconModule, GameCombatInProgressPillComponent],
})
export class GameNavBarComponent extends NavBarComponent {
    private readonly gameService = inject(GameService);
    private readonly sessionLeaveService = inject(SessionLeaveService);

    protected readonly count = this.gameService.getCountdown();
    protected readonly isDebugMode = computed(() => {
        return this.gameService.getGame()()?.debugMode;
    });

    protected readonly isCombatInProgress = computed(() => {
        return this.gameService.getPlayersInCombat() !== null;
    });

    protected onHomeClicked(): void {
        this.sessionLeaveService.leaveToHome();
    }
}
