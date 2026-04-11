import { Component, computed, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { GameTimerComponent } from '@app/components/game/game-timer/game-timer.component';
import { ConfirmationModalComponent } from '@app/components/modals/confirmation-modal/confirmation-modal.component';
import { NavBarComponent } from '@app/components/nav-bar/nav-bar.component';
import { GameService } from '@app/services/game/game.service';
import { SessionLeaveService } from '@app/services/session-leave/session-leave.service';

@Component({
    selector: 'app-game-nav-bar',
    templateUrl: './game-nav-bar.component.html',
    styleUrl: './game-nav-bar.component.scss',
    imports: [MatIconModule, ConfirmationModalComponent, GameTimerComponent],
})
export class GameNavBarComponent extends NavBarComponent {
    private readonly gameService = inject(GameService);
    private readonly sessionLeaveService = inject(SessionLeaveService);

    protected readonly countdown = this.gameService.getCountdown();

    protected readonly displayGiveUpModal = signal<boolean>(false);

    protected readonly isDebugMode = computed(() => {
        return this.gameService.getGame()()?.debugMode;
    });

    protected readonly isCombatInProgress = this.gameService.isCombatActive();

    protected onHomeClicked(): void {
        this.displayGiveUpModal.set(true);
    }

    protected leaveToHome(): void {
        this.sessionLeaveService.leaveToHome();
    }
}
