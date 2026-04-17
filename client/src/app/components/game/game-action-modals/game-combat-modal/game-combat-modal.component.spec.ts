/**
 * TESTING STRATEGY (SPRINT 3 — classic game mode, combat)
 * Component: `GameCombatModalComponent` — `TestBed` with stubbed `GameService` and `PlayerService`.
 * `GameService`: signals for `getPlayersInCombat`, `getCombatInfo`, `getGame`, `getCombatCountdown`;
 * `choosePosture` as a spy; combat event streams are stubbed with empty observables.
 * `PlayerService.getPlayer` returns the initiator (known id for the payload). `NO_ERRORS_SCHEMA`: no player cards or child icons setup.
 *
 * HAPPY PATHS:
 * - First posture click: one `choosePosture` call with `gameId`, `playerId`, `posture`.
 *
 * UI CONSTRAINTS:
 * - Second click on the same posture in the same round: no extra call (client-side guard).
 *
 * Test descriptions were drafted with AI assistance.
 */

import { NO_ERRORS_SCHEMA, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatIconRegistry } from '@angular/material/icon';
import { DomSanitizer } from '@angular/platform-browser';
import { GameService } from '@app/services/game/game.service';
import { PlayerService } from '@app/services/player/player.service';
import { POSTURE_SELECTION_TIMEOUT_DELAY } from '@common/common.constants';
import { CombatPosture } from '@common/enum/combat-posture.enum';
import { GameStyle } from '@common/enum/game-style.enum';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { CombatInfoPayload } from '@common/interface/socket-emit-payloads.interface';
import { PlayerCombatInfo } from '@common/interface/player-combat-stats.interface';
import { Subject } from 'rxjs';
import { GameCombatModalComponent } from './game-combat-modal.component';

describe('GameCombatModalComponent', () => {
    let fixture: ComponentFixture<GameCombatModalComponent>;
    let choosePostureSpy: jasmine.Spy;
    let combatInfoSig: ReturnType<typeof signal<CombatInfoPayload | null>>;
    let nextRoundSubject: Subject<void>;
    let combatEndedSubject: Subject<void>;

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

    const buildCombatPayload = (): CombatInfoPayload => {
        const initiator = buildPlayer('init-id', 'Init');
        const attacked = buildPlayer('def-id', 'Def');
        const initiatorInfo: PlayerCombatInfo = {
            player: initiator,
            round: 1,
            attackDieValue: 3,
            defenseDieValue: 2,
            attackPostureBonus: 2,
            defensePostureBonus: 0,
            iceMalus: 0,
            damageDealt: 2,
        };
        const attackedInfo: PlayerCombatInfo = {
            player: attacked,
            round: 1,
            attackDieValue: 1,
            defenseDieValue: 4,
            attackPostureBonus: 0,
            defensePostureBonus: 2,
            iceMalus: 0,
            damageDealt: 0,
        };

        return { combatInfo: [initiatorInfo, attackedInfo], players: [initiator, attacked] };
    };

    beforeEach(async () => {
        choosePostureSpy = jasmine.createSpy('choosePosture');
        const initiator = buildPlayer('init-id', 'Init');
        const attacked = buildPlayer('def-id', 'Def');
        const gameSig = signal<Game | null>({ id: 'game-spec', debugMode: false } as Game);
        combatInfoSig = signal<CombatInfoPayload | null>(null);
        nextRoundSubject = new Subject<void>();
        combatEndedSubject = new Subject<void>();

        await TestBed.configureTestingModule({
            imports: [GameCombatModalComponent],
            providers: [
                {
                    provide: GameService,
                    useValue: {
                        getPlayersInCombat: () => signal([initiator, attacked]),
                        getCombatInfo: () => combatInfoSig,
                        getGame: () => gameSig,
                        getCombatCountdown: () => signal(POSTURE_SELECTION_TIMEOUT_DELAY),
                        choosePosture: choosePostureSpy,
                        onCombatNextRound$: nextRoundSubject.asObservable(),
                        onCombatEnded$: combatEndedSubject.asObservable(),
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

        const iconRegistry = TestBed.inject(MatIconRegistry);
        const sanitizer = TestBed.inject(DomSanitizer);
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        const svgLiteral = sanitizer.bypassSecurityTrustHtml(svg.outerHTML);
        iconRegistry.addSvgIconLiteral('d4', svgLiteral);
        iconRegistry.addSvgIconLiteral('d6', svgLiteral);

        fixture = TestBed.createComponent(GameCombatModalComponent);
        fixture.detectChanges();
    });

    it('should prevent duplicate posture submission within the same round', () => {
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

    it('should render combat results component when combat info is available', () => {
        combatInfoSig.set(buildCombatPayload());
        fixture.detectChanges();

        const text = fixture.nativeElement.textContent as string;
        expect(text).toContain('Résultats de la ronde 1');
        expect(text).toContain('Init attaque Def');
    });

    it('should clear the selected posture when the combat round advances or ends', () => {
        const component = fixture.componentInstance as unknown as { selectedPosture: () => CombatPosture | null };
        const buttons = fixture.nativeElement.querySelectorAll('.position-button') as NodeListOf<HTMLButtonElement>;

        buttons[0].click();
        fixture.detectChanges();
        expect(component.selectedPosture()).toBe(CombatPosture.Offensive);

        nextRoundSubject.next();
        fixture.detectChanges();
        expect(component.selectedPosture()).toBeNull();

        buttons[1].click();
        fixture.detectChanges();
        expect(component.selectedPosture()).toBe(CombatPosture.Defensive);

        combatEndedSubject.next();
        fixture.detectChanges();
        expect(component.selectedPosture()).toBeNull();
    });
});
