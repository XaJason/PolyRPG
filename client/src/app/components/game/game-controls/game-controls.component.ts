import { Component, computed, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { GameService } from '@app/services/game/game.service';

@Component({
    selector: 'app-game-controls',
    imports: [MatIconModule],
    templateUrl: './game-controls.component.html',
    styleUrl: './game-controls.component.scss',
})
export class GameControlsComponent {
    private readonly gameService = inject(GameService);

    protected readonly game = this.gameService.getGame();
    protected readonly selfPlayer = this.gameService.getSelfPlayer();
    protected readonly isSelfInTurn = this.gameService.getIsSelfInTurn();
    protected readonly canInteractDuringTurn = this.gameService.getCanInteractDuringTurn();
    protected readonly hasAttackableAdjacentEnemy = this.gameService.getHasAttackableAdjacentEnemy();
    protected readonly isPreTurnNotificationVisible = this.gameService.getIsPreTurnNotificationVisible();
    protected readonly isActionTargetSelectionActive = this.gameService.getIsActionTargetSelectionActive();

    protected readonly canEndTurn = computed(() => {
        const game = this.game();
        const self = this.selfPlayer();
        if (!game || !self) return false;

        if (this.isPreTurnNotificationVisible()) return false;

        if (game.debugMode && self.isHost) return true;
        return this.isSelfInTurn();
    });

    protected readonly canExecuteAction = computed(() => {
        const self = this.selfPlayer();
        const hasRemainingActions = !!self && self.state.remainingActions > 0;
        return this.canInteractDuringTurn() && hasRemainingActions && this.hasAttackableAdjacentEnemy();
    });

    protected onEndTurnClick(): void {
        const game = this.game();
        if (!game || !this.canEndTurn()) return;

        const playerId = game.turnOrder.at(game.currentPlayerIndex);
        if (!playerId) return;

        this.gameService.setActionTargetSelectionActive(false);
        this.gameService.endTurn({
            gameId: game.id,
            playerId,
        });
    }

    protected onExecuteActionClick(): void {
        if (!this.canExecuteAction()) return;
        this.gameService.toggleActionTargetSelection();
    }
}
