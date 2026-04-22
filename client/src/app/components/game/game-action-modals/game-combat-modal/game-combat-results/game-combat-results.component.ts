import { Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { BIG_DIE, SMALL_DIE } from '@common/common.constants';
import { GameStyle } from '@common/enum/game-style.enum';
import { PlayerCombatInfo } from '@common/interface/player-combat-stats.interface';
import { CombatInfoPayload } from '@common/interface/socket-emit-payloads.interface';

// AI Declaration: AI was used to extract and interpret the statistics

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
    actors: CombatActorDisplayInfo[];
    totalsDifference: number;
}

@Component({
    selector: 'app-game-combat-results',
    imports: [MatIconModule],
    templateUrl: './game-combat-results.component.html',
    styleUrl: './game-combat-results.component.scss',
})
export class GameCombatResultsComponent {
    readonly combatInfo = input.required<CombatInfoPayload>();

    protected readonly currentRound = computed(() => this.combatInfo().combatInfo[0].round);

    protected readonly combatRounds = computed<CombatRoundDisplayInfo[]>(() => {
        const [initiatorInfo, attackedInfo] = this.combatInfo().combatInfo;
        return [this.createRoundDisplayInfo(initiatorInfo, attackedInfo), this.createRoundDisplayInfo(attackedInfo, initiatorInfo)];
    });

    protected formatSignedValue(value: number): string {
        if (value > 0) return `+${value}`;
        return `${value}`;
    }

    protected getDieIcon(dieFaces: number): DieIconName {
        return dieFaces === BIG_DIE ? 'd6' : 'd4';
    }

    private createRoundDisplayInfo(attackerInfo: PlayerCombatInfo, defenderInfo: PlayerCombatInfo): CombatRoundDisplayInfo {
        const attacker = this.buildAttackerDisplay(attackerInfo);
        const defender = this.buildDefenderDisplay(defenderInfo);

        return {
            title: `${attackerInfo.player.name} attacks ${defenderInfo.player.name}`,
            actors: [attacker, defender],
            totalsDifference: Math.max(0, attacker.total - defender.total),
        };
    }

    private buildAttackerDisplay(attackerInfo: PlayerCombatInfo): CombatActorDisplayInfo {
        const penalty = attackerInfo.iceMalus;
        return {
            playerName: attackerInfo.player.name,
            actionLabel: 'attacks',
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
            actionLabel: 'defending',
            baseValue: defenderInfo.player.specs.defense,
            postureBonus: defenderInfo.defensePostureBonus,
            dieFaces: this.getDefenseDieFaces(defenderInfo),
            dieResult: defenderInfo.defenseDieValue,
            penalty,
            total: defenderInfo.player.specs.defense + defenderInfo.defensePostureBonus + defenderInfo.defenseDieValue - penalty,
        };
    }

    private getAttackDieFaces(combatInfo: PlayerCombatInfo): number {
        return combatInfo.player.specs.style === GameStyle.Offensive ? BIG_DIE : SMALL_DIE;
    }

    private getDefenseDieFaces(combatInfo: PlayerCombatInfo): number {
        return combatInfo.player.specs.style === GameStyle.Defensive ? BIG_DIE : SMALL_DIE;
    }
}
