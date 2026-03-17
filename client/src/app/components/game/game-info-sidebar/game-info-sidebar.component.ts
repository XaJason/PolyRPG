import { Component, computed, inject } from '@angular/core';
import { InfoPillComponent } from '@app/components/info-pill/info-pill.component';
import { PlayerGameInfoCardComponent } from '@app/components/player-game-info-card/player-game-info-card.component';
import { GameService } from '@app/services/game/game.service';
import { Player } from '@common/interface/player.interface';

const PLAYER_TURN_WAITING_TEXT = 'En attente de joueurs...';
const PLAYER_TURN_PRE_TURN_TEXT = (playerName: string, countdown: number) => `Le tour de ${playerName} commence dans ${countdown} s...`;
const PLAYER_TURN_ACTIVE_TEXT = (playerName: string) => `C'est au tour de ${playerName}!`;

@Component({
    selector: 'app-game-info-sidebar',
    imports: [InfoPillComponent, PlayerGameInfoCardComponent],
    templateUrl: './game-info-sidebar.component.html',
    styleUrl: './game-info-sidebar.component.scss',
})
export class GameInfoSidebarComponent {
    private readonly gameService = inject(GameService);

    protected readonly game = this.gameService.getGame();
    protected readonly currentPlayerCount = this.gameService.currentPlayerCount;
    protected readonly currentTurnPlayerId = this.gameService.getCurrentTurnPlayerId();
    protected readonly countdown = this.gameService.getCountdown();
    protected readonly isGameReady = this.gameService.getIsGameReady();
    protected readonly isPreTurnNotificationVisible = this.gameService.getIsPreTurnNotificationVisible();

    private readonly displayedTurnPlayerName = computed(() => {
        return this.gameService.currentTurnPlayer()?.name ?? '?';
    });

    protected readonly playerTurnText = computed(() => {
        if (!this.isGameReady()) return PLAYER_TURN_WAITING_TEXT;
        if (this.isPreTurnNotificationVisible()) return PLAYER_TURN_PRE_TURN_TEXT(this.displayedTurnPlayerName(), this.countdown());
        return PLAYER_TURN_ACTIVE_TEXT(this.displayedTurnPlayerName());
    });

    protected getPlayerFromId(playerId: string): Player | null {
        const game = this.game();
        if (!game) return null;

        return game.players.find((player) => player.id === playerId) ?? null;
    }
}
