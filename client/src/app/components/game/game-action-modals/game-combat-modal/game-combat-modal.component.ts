import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { PlayerGameInfoCardComponent } from '@app/components/player-game-info-card/player-game-info-card.component';
import { GameService } from '@app/services/game/game.service';
import { MatIconModule } from '@angular/material/icon';
import { PlayerService } from '@app/services/player/player.service';
import { CombatPosture } from '@common/enum/combat-posture.enum';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { GameCombatResultsComponent } from './game-combat-results/game-combat-results.component';
import { GameTimerComponent } from '@app/components/game/game-timer/game-timer.component';

@Component({
    selector: 'app-game-combat-modal',
    imports: [PlayerGameInfoCardComponent, GameTimerComponent, GameCombatResultsComponent, MatIconModule],
    templateUrl: './game-combat-modal.component.html',
    styleUrls: ['./game-combat-modal.component.scss'],
})
export class GameCombatModalComponent implements OnInit {
    private readonly destroyRef = inject(DestroyRef);
    private readonly playerService = inject(PlayerService);
    private readonly gameService = inject(GameService);

    protected readonly combatPosture = CombatPosture;

    private readonly playersInCombat = this.gameService.getPlayersInCombat();
    protected readonly combatInfo = this.gameService.getCombatInfo();

    private readonly gameId = computed(() => this.gameService.getGame()()?.id ?? '');
    private readonly playerId = computed(() => this.playerService.getPlayer()?.id ?? '');

    protected readonly initiatorPlayer = computed(() => this.playersInCombat()?.at(0));
    protected readonly attackedPlayer = computed(() => this.playersInCombat()?.at(1));
    protected readonly selectedPosture = signal<CombatPosture | null>(null);
    protected readonly hasChosenPosture = computed(() => this.selectedPosture() !== null);

    protected readonly combatCountdown = this.gameService.getCombatCountdown();

    ngOnInit(): void {
        this.gameService.onCombatNextRound$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.onNextRound());
        this.gameService.onCombatEnded$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.onCombatEnded());
    }

    private onNextRound(): void {
        this.selectedPosture.set(null);
    }

    private onCombatEnded(): void {
        this.selectedPosture.set(null);
    }

    protected chooseCombatPosture(posture: CombatPosture): void {
        if (this.hasChosenPosture()) return;

        this.selectedPosture.set(posture);
        this.gameService.choosePosture({ gameId: this.gameId(), playerId: this.playerId(), posture });
    }
}
