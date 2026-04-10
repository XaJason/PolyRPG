/**
 * TESTING STRATEGY (SPRINT 3 — classic game mode, combat)
 * Component: `GameCombatTimerComponent` — single dependency: `GameService.getCombatCountdown()`.
 * Test: provide a fake signal (integer) and read `#combat-countdown` in the DOM. Actual duration (e.g. 10s)
 * is enforced by the server; here we only verify signal → template binding.
 *
 * HAPPY PATHS:
 * - Display a strictly positive countdown (example value from the signal).
 *
 * EDGE CASES:
 * - Signal at 0: display “0” (typical lower bound before the choice window ends).
 *
 * Test descriptions were drafted with AI assistance.
 */

import { NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GameService } from '@app/services/game/game.service';
import { GameCombatTimerComponent } from './game-combat-timer.component';

const SAMPLE_COMBAT_COUNTDOWN = 7;
const ZERO_COMBAT_COUNTDOWN = 0;

describe('GameCombatTimerComponent', () => {
    let fixture: ComponentFixture<GameCombatTimerComponent>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [GameCombatTimerComponent],
            providers: [
                {
                    provide: GameService,
                    useValue: {
                        getCombatCountdown: () => signal(SAMPLE_COMBAT_COUNTDOWN),
                    },
                },
            ],
            schemas: [NO_ERRORS_SCHEMA],
        }).compileComponents();

        fixture = TestBed.createComponent(GameCombatTimerComponent);
        fixture.detectChanges();
    });

    it('should render the numeric value returned by getCombatCountdown', () => {
        const el = fixture.nativeElement.querySelector('#combat-countdown span:last-child');
        expect(el?.textContent?.trim()).toBe(String(SAMPLE_COMBAT_COUNTDOWN));
    });

    it('should render 0 when the countdown signal is zero', async () => {
        TestBed.resetTestingModule();
        await TestBed.configureTestingModule({
            imports: [GameCombatTimerComponent],
            providers: [
                {
                    provide: GameService,
                    useValue: {
                        getCombatCountdown: () => signal(ZERO_COMBAT_COUNTDOWN),
                    },
                },
            ],
            schemas: [NO_ERRORS_SCHEMA],
        }).compileComponents();

        const f = TestBed.createComponent(GameCombatTimerComponent);
        f.detectChanges();
        const el = f.nativeElement.querySelector('#combat-countdown span:last-child');
        expect(el?.textContent?.trim()).toBe(String(ZERO_COMBAT_COUNTDOWN));
    });
});
