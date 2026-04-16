/**
 * TESTING STRATEGY (SPRINT 3 — classic game mode, combat)
 * Component: `GameCombatResultsComponent` — `input.required<CombatInfoPayload>()`; no injected service.
 * Test: `setInput('combatInfo', payload)` and inspect the computed round data directly; this avoids
 * rendering the Material icon template while still covering the combat presentation logic.
 *
 * HAPPY PATHS:
 * - Compute both attack perspectives and the totals difference for a round.
 * - Compute a non-zero `iceMalus` penalty and signed formatting.
 *
 * Test descriptions were drafted with AI assistance.
 */

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BIG_DIE, SMALL_DIE } from '@common/common.constants';
import { GameStyle } from '@common/enum/game-style.enum';
import { CombatInfoPayload } from '@common/interface/socket-emit-payloads.interface';
import { PlayerCombatInfo } from '@common/interface/player-combat-stats.interface';
import { Player } from '@common/interface/player.interface';
import { GameCombatResultsComponent } from './game-combat-results.component';

describe('GameCombatResultsComponent', () => {
    let fixture: ComponentFixture<GameCombatResultsComponent>;

    const POSITIVE_TEST_VALUE = 3;
    const NEGATIVE_TEST_VALUE = -2;

    const basePlayer = (name: string): Player =>
        ({
            id: 'p1',
            name,
            avatarIndex: 0,
            specs: { health: 10, speed: 4, attack: 5, defense: 6, style: GameStyle.Offensive },
            stats: {
                numberOfTurns: 0,
                numberOfBattlesWon: 0,
                numberOfBattlesLost: 0,
                totalHealthLost: 0,
                totalDamageDealt: 0,
                visitedTilesPercentage: 0,
            },
            isHost: true,
            isVirtual: false,
            state: {
                remainingHealth: 10,
                remainingMoves: 4,
                remainingActions: 1,
                numberOfBattlesWon: 0,
                hasFlag: false,
            },
        }) as Player;

    const makePayload = (iceA: number, iceD: number): CombatInfoPayload => {
        const a = basePlayer('Alpha');
        const b = basePlayer('Bravo');
        const infoA: PlayerCombatInfo = {
            player: a,
            round: 2,
            attackDieValue: 3,
            defenseDieValue: 2,
            attackPostureBonus: 2,
            defensePostureBonus: 0,
            iceMalus: iceA,
            damageDealt: 2,
        };
        const infoB: PlayerCombatInfo = {
            player: b,
            round: 2,
            attackDieValue: 2,
            defenseDieValue: 4,
            attackPostureBonus: 0,
            defensePostureBonus: 2,
            iceMalus: iceD,
            damageDealt: 1,
        };
        return { combatInfo: [infoA, infoB], players: [a, b] };
    };

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [GameCombatResultsComponent],
        }).compileComponents();

        fixture = TestBed.createComponent(GameCombatResultsComponent);
    });

    it('should show the round number, both attack titles, and the totals difference label', () => {
        fixture.componentRef.setInput('combatInfo', makePayload(0, 0));
        const component = fixture.componentInstance as unknown as {
            currentRound: () => number;
            combatRounds: () => { title: string; totalsDifference: number }[];
        };

        const combatRounds = component.combatRounds();

        expect(component.currentRound()).toBe(2);
        expect(combatRounds[0].title).toBe('Alpha attaque Bravo');
        expect(combatRounds[1].title).toBe('Bravo attaque Alpha');
        expect(combatRounds[0].totalsDifference).toBeGreaterThanOrEqual(0);
    });

    it('should show a formatted penalty line when iceMalus is set on a fighter', () => {
        fixture.componentRef.setInput('combatInfo', makePayload(2, 0));
        const component = fixture.componentInstance as unknown as {
            combatRounds: () => {
                actors: { penalty: number; total: number }[];
            }[];
            formatSignedValue: (value: number) => string;
        };

        const combatRounds = component.combatRounds();

        expect(combatRounds[0].actors[0].penalty).toBe(2);
        expect(component.formatSignedValue(-combatRounds[0].actors[0].penalty)).toBe('-2');
    });

    it('should use the big and small dice according to the combatant styles', () => {
        const attacker = basePlayer('Alpha');
        const defender = basePlayer('Bravo');
        attacker.specs.style = GameStyle.Defensive;
        defender.specs.style = GameStyle.Defensive;

        const attackerInfo: PlayerCombatInfo = {
            player: attacker,
            round: 2,
            attackDieValue: 3,
            defenseDieValue: 2,
            attackPostureBonus: 2,
            defensePostureBonus: 0,
            iceMalus: 0,
            damageDealt: 2,
        };
        const defenderInfo: PlayerCombatInfo = {
            player: defender,
            round: 2,
            attackDieValue: 2,
            defenseDieValue: 4,
            attackPostureBonus: 0,
            defensePostureBonus: 2,
            iceMalus: 0,
            damageDealt: 1,
        };

        const component = fixture.componentInstance as unknown as {
            getAttackDieFaces: (combatInfo: PlayerCombatInfo) => number;
            getDefenseDieFaces: (combatInfo: PlayerCombatInfo) => number;
            formatSignedValue: (value: number) => string;
        };

        expect(component.getAttackDieFaces(attackerInfo)).toBe(SMALL_DIE);
        expect(component.getDefenseDieFaces(defenderInfo)).toBe(BIG_DIE);
        expect(component.formatSignedValue(POSITIVE_TEST_VALUE)).toBe(`+${POSITIVE_TEST_VALUE}`);
        expect(component.formatSignedValue(0)).toBe('0');
        expect(component.formatSignedValue(NEGATIVE_TEST_VALUE)).toBe(`${NEGATIVE_TEST_VALUE}`);
    });
});
