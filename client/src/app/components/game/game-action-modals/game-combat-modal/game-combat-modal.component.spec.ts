/**
 * TESTING STRATEGY (SPRINT 3 — classic game mode, combat)
 * Component: `GameCombatModalComponent` — `TestBed` with stubbed `GameService` and `PlayerService`.
 * `GameService`: signals for `getPlayersInCombat`, `getCombatInfo`, `getGame`, `getCombatCountdown`;
 * `choosePosture` as a spy; `onCombatNextRound$` / `onCombatEnded$` exposed via `Subject` to drive events.
 * `PlayerService.getPlayer` returns the initiator (known id for the payload). `NO_ERRORS_SCHEMA`: no player cards or child icons setup.
 *
 * HAPPY PATHS:
 * - First posture click: one `choosePosture` call with `gameId`, `playerId`, `posture`.
 *
 * EDGE CASES / UI CONSTRAINTS:
 * - Second click on the same posture in the same round: no extra call (client-side guard).
 * - After `onCombatNextRound$` emits: local state resets — a new click issues a second call.
 *
 * Test descriptions were drafted with AI assistance.
 */

import { NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { GameService } from '@app/services/game/game.service';
import { PlayerService } from '@app/services/player/player.service';
import { POSTURE_SELECTION_TIMEOUT_DELAY } from '@common/common.constants';
import { CombatPosture } from '@common/enum/combat-posture.enum';
import { GameStyle } from '@common/enum/game-style.enum';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { Subject } from 'rxjs';
import { GameCombatModalComponent } from './game-combat-modal.component';

describe('GameCombatModalComponent', () => {
    let fixture: ComponentFixture<GameCombatModalComponent>;
    let choosePostureSpy: jasmine.Spy;
    const nextRound$ = new Subject<void>();
    const combatEnded$ = new Subject<void>();

    const buildPlayer = (id: string, name: string): Player =>
        ({
            id,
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

    beforeEach(async () => {
        choosePostureSpy = jasmine.createSpy('choosePosture');
        const initiator = buildPlayer('init-id', 'Init');
        const attacked = buildPlayer('def-id', 'Def');
        const gameSig = signal<Game | null>({ id: 'game-spec', debugMode: false } as Game);

        await TestBed.configureTestingModule({
            imports: [GameCombatModalComponent],
            providers: [
                {
                    provide: GameService,
                    useValue: {
                        getPlayersInCombat: () => signal([initiator, attacked]),
                        getCombatInfo: () => signal(null),
                        getGame: () => gameSig,
                        getCombatCountdown: () => signal(POSTURE_SELECTION_TIMEOUT_DELAY),
                        choosePosture: choosePostureSpy,
                        onCombatNextRound$: nextRound$.asObservable(),
                        onCombatEnded$: combatEnded$.asObservable(),
                    },
                },
                {
                    provide: PlayerService,
                    useValue: {
                        getPlayer: (): Player => initiator,
                    },
                },
            ],
            schemas: [NO_ERRORS_SCHEMA],
        }).compileComponents();

        fixture = TestBed.createComponent(GameCombatModalComponent);
        fixture.detectChanges();
    });

    it('should not call choosePosture again on a second click on the same posture in the same round', () => {
        const buttons = fixture.nativeElement.querySelectorAll('.position-button') as NodeListOf<HTMLButtonElement>;
        expect(buttons.length).toBeGreaterThanOrEqual(2);
        buttons[0].click();
        fixture.detectChanges();
        buttons[0].click();
        fixture.detectChanges();
        expect(choosePostureSpy).toHaveBeenCalledTimes(1);
        expect(choosePostureSpy).toHaveBeenCalledWith(
            jasmine.objectContaining({
                gameId: 'game-spec',
                playerId: 'init-id',
                posture: CombatPosture.Offensive,
            }),
        );
    });

    it('should call choosePosture again after onCombatNextRound emits when selecting a new posture', () => {
        const buttons = fixture.nativeElement.querySelectorAll('.position-button') as NodeListOf<HTMLButtonElement>;
        buttons[1].click();
        fixture.detectChanges();
        expect(choosePostureSpy).toHaveBeenCalledTimes(1);

        nextRound$.next();
        fixture.detectChanges();

        buttons[0].click();
        fixture.detectChanges();
        expect(choosePostureSpy).toHaveBeenCalledTimes(2);
    });
});
