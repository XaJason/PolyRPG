/**
 * TESTING STRATEGY (SPRINT 3 — classic game mode, combat)
 * Component: `GameCombatResultsComponent` — `input.required<CombatInfoPayload>()`; no injected service.
 * Test: `setInput('combatInfo', payload)` then `detectChanges()`; assert rendered text (round titles,
 * attack/defense labels, difference). `MatIconRegistry.getNamedSvgIcon` is spied to return an SVG via `of(...)`
 * to avoid Material errors at test startup (not testing the icon registry). `NO_ERRORS_SCHEMA` elsewhere.
 *
 * HAPPY PATHS:
 * - Render a round with both attack perspectives and the “Différence des totaux” line (UI copy may stay French).
 * - Render with non-zero `iceMalus` on a fighter: the “Pénalité” line shows the malus (classic terrain combat; formatting variant).
 *
 * Test descriptions were drafted with AI assistance.
 */

import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatIconRegistry } from '@angular/material/icon';
import { of } from 'rxjs';
import { GameStyle } from '@common/enum/game-style.enum';
import { CombatInfoPayload } from '@common/interface/socket-emit-payloads.interface';
import { PlayerCombatInfo } from '@common/interface/player-combat-stats.interface';
import { Player } from '@common/interface/player.interface';
import { GameCombatResultsComponent } from './game-combat-results.component';

describe('GameCombatResultsComponent', () => {
    let fixture: ComponentFixture<GameCombatResultsComponent>;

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
            schemas: [NO_ERRORS_SCHEMA],
        }).compileComponents();

        const iconRegistry = TestBed.inject(MatIconRegistry);
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        spyOn(iconRegistry, 'getNamedSvgIcon').and.returnValue(of(svg));

        fixture = TestBed.createComponent(GameCombatResultsComponent);
    });

    it('should show the round number, both attack titles, and the totals difference label', () => {
        fixture.componentRef.setInput('combatInfo', makePayload(0, 0));
        fixture.detectChanges();
        const text = fixture.nativeElement.textContent as string;
        expect(text).toContain('Résultats de la ronde 2');
        expect(text).toContain('Alpha attaque Bravo');
        expect(text).toContain('Bravo attaque Alpha');
        expect(text).toContain('Différence des totaux');
    });

    it('should show a formatted penalty line when iceMalus is set on a fighter', () => {
        fixture.componentRef.setInput('combatInfo', makePayload(2, 0));
        fixture.detectChanges();
        const text = fixture.nativeElement.textContent as string;
        expect(text).toContain('Pénalité');
        expect(text).toContain('+2');
    });
});
