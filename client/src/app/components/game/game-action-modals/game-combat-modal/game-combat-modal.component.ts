import { Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { PlayerGameInfoCardComponent } from '@app/components/player-game-info-card/player-game-info-card.component';
import { GameService } from '@app/services/game/game.service';
import { GameCombatInProgressPillComponent } from '@app/components/game/game-combat-in-progress-pill/game-combat-in-progress-pill.component';
import { MatIconModule } from '@angular/material/icon';
import { PlayerService } from '@app/services/player/player.service';
import { CombatPosture } from '@common/enum/combat-posture.enum';
import { GameStyle } from '@common/enum/game-style.enum';
import { PlayerCombatInfo } from '@common/interface/player-combat-stats.interface';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
// import { PlayerService } from '@app/services/player/player.service';

// AI Declaration : AI was used to extract and format the stats from the payload

const OFFENSIVE_STYLE_DIE_FACES = 6;
const DEFENSIVE_STYLE_DIE_FACES = 4;

interface CombatActorDisplayInfo {
    playerName: string;
    actionLabel: string;
    baseValue: number;
    postureBonus: number;
    dieFaces: number;
    dieResult: number;
    penalty: number;
    total: number;
}

type DieIconName = 'd4' | 'd6';

interface CombatRoundDisplayInfo {
    title: string;
    attacker: CombatActorDisplayInfo;
    defender: CombatActorDisplayInfo;
    totalsDifference: number;
}

@Component({
    selector: 'app-game-combat-modal',
    imports: [PlayerGameInfoCardComponent, GameCombatInProgressPillComponent, MatIconModule],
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
    protected readonly combatRounds = computed<CombatRoundDisplayInfo[] | null>(() => {
        const infoPayload = this.combatInfo();
        if (!infoPayload) return null;

        const [initiatorInfo, attackedInfo] = infoPayload.combatInfo;
        return [this.createRoundDisplayInfo(initiatorInfo, attackedInfo), this.createRoundDisplayInfo(attackedInfo, initiatorInfo)];
    });

    protected readonly currentRound = signal<number>(0);

    ngOnInit(): void {
        this.gameService.onCombatInfo$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
            this.currentRound.update((round) => round + 1);
        });

        this.gameService.onCombatNextRound$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.onNextRound());
        this.gameService.onCombatEnded$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => this.onCombatEnded());
    }

    private onNextRound(): void {
        this.selectedPosture.set(null);
    }

    private onCombatEnded(): void {
        this.currentRound.set(0);
        this.selectedPosture.set(null);
    }

    protected formatSignedValue(value: number): string {
        if (value > 0) return `+${value}`;
        return `${value}`;
    }

    private createRoundDisplayInfo(attackerInfo: PlayerCombatInfo, defenderInfo: PlayerCombatInfo): CombatRoundDisplayInfo {
        const attacker = this.buildAttackerDisplay(attackerInfo);
        const defender = this.buildDefenderDisplay(defenderInfo);

        return {
            title: `${attackerInfo.player.name} attaque ${defenderInfo.player.name}`,
            attacker,
            defender,
            totalsDifference: Math.max(0, attacker.total - defender.total),
        };
    }

    private buildAttackerDisplay(attackerInfo: PlayerCombatInfo): CombatActorDisplayInfo {
        const penalty = attackerInfo.iceMalus;
        return {
            playerName: attackerInfo.player.name,
            actionLabel: 'attaque',
            baseValue: attackerInfo.player.specs.attack,
            postureBonus: attackerInfo.attackPostureBonus,
            dieFaces: this.getAttackDieFaces(attackerInfo),
            dieResult: attackerInfo.attackDieValue,
            penalty,
            total: attackerInfo.player.specs.attack + attackerInfo.attackPostureBonus + attackerInfo.attackDieValue - penalty,
        };
    }

    private buildDefenderDisplay(defenderInfo: PlayerCombatInfo): CombatActorDisplayInfo {
        const penalty = defenderInfo.iceMalus;
        return {
            playerName: defenderInfo.player.name,
            actionLabel: 'se défend',
            baseValue: defenderInfo.player.specs.defense,
            postureBonus: defenderInfo.defensePostureBonus,
            dieFaces: this.getDefenseDieFaces(defenderInfo),
            dieResult: defenderInfo.defenseDieValue,
            penalty,
            total: defenderInfo.player.specs.defense + defenderInfo.defensePostureBonus + defenderInfo.defenseDieValue - penalty,
        };
    }

    protected getDieIcon(dieFaces: number): DieIconName {
        return dieFaces === OFFENSIVE_STYLE_DIE_FACES ? 'd6' : 'd4';
    }

    private getAttackDieFaces(combatInfo: PlayerCombatInfo): number {
        return combatInfo.player.specs.style === GameStyle.Offensive ? OFFENSIVE_STYLE_DIE_FACES : DEFENSIVE_STYLE_DIE_FACES;
    }

    private getDefenseDieFaces(combatInfo: PlayerCombatInfo): number {
        return combatInfo.player.specs.style === GameStyle.Defensive ? OFFENSIVE_STYLE_DIE_FACES : DEFENSIVE_STYLE_DIE_FACES;
    }

    protected chooseCombatPosture(posture: CombatPosture): void {
        if (this.hasChosenPosture()) return;

        this.selectedPosture.set(posture);
        this.gameService.choosePosture({ gameId: this.gameId(), playerId: this.playerId(), posture });
    }
}
