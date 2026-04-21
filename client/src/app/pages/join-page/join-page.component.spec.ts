/**
 * TESTING STRATEGY (SPRINT 2)
 * Verifies JoinPageComponent class logic in isolation: game loading and filtering,
 * image fetching, navigation, and hover state management.
 * All four injected services (GamesService, GameMapService, NavigationService,
 * NotificationService) are replaced with Jasmine spies so no real HTTP or
 * navigation calls are made. Child component imports are stripped via
 * overrideComponent to keep this a pure unit test with no template dependencies.
 *
 * EDGE CASES:
 * - loadGames — null response: the API may return null instead of an empty array;
 *   the component must clear `games` rather than
 *   crashing on a downstream `.filter()` call.
 * - isJoinableGame — capacity boundary: a game with exactly one slot remaining
 *   must be included, while a game at max capacity must be excluded, verifying
 *   the filter uses strict inequality.
 *
 * AI USAGE DECLARATION:
 * - Header comments
 * - Tests
 */
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MAP_LOADING_ERROR_MESSAGE } from '@app/constants/messages.constants';
import { JoinPageComponent } from '@app/pages/join-page/join-page.component';
import { GameMapService } from '@app/services/game-map/game-map.service';
import { GamesService } from '@app/services/games/games.service';
import { NavigationService } from '@app/services/navigation/navigation.service';
import { NotificationService } from '@app/services/notification/notification.service';
import { GameMap } from '@common/interface/game-map.interface';
import { GameInfo } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { Subject, of, throwError } from 'rxjs';
import { environment } from '@env/environment';

const makeGame = (overrides: Partial<GameInfo> = {}): GameInfo =>
    ({
        id: 'game-1',
        isStarted: false,
        players: [],
        maxPlayers: 4,
        gameMap: { id: 'map-1', isVisible: true, previewUrl: '' } as GameMap,
        ...overrides,
    }) as GameInfo;

const EXPECTED_API_CALLS = 3;

describe('JoinPageComponent', () => {
    let component: JoinPageComponent;
    let fixture: ComponentFixture<JoinPageComponent>;
    let gamesServiceSpy: jasmine.SpyObj<GamesService>;
    let gameMapServiceSpy: jasmine.SpyObj<GameMapService>;
    let navigationServiceSpy: jasmine.SpyObj<NavigationService>;
    let notificationServiceSpy: jasmine.SpyObj<NotificationService>;
    let availableGamesUpdated$: Subject<void>;

    beforeEach(async () => {
        availableGamesUpdated$ = new Subject<void>();

        gamesServiceSpy = jasmine.createSpyObj('GamesService', ['getAllGames'], {
            onAvailableGamesUpdated$: availableGamesUpdated$,
        });
        gameMapServiceSpy = jasmine.createSpyObj('GameMapService', ['getGameMapPreview']);
        navigationServiceSpy = jasmine.createSpyObj('NavigationService', ['goHome', 'goToPlayerPage']);
        notificationServiceSpy = jasmine.createSpyObj('NotificationService', ['show']);

        gamesServiceSpy.getAllGames.and.returnValue(of([]));

        await TestBed.configureTestingModule({
            imports: [JoinPageComponent],
            providers: [
                { provide: GamesService, useValue: gamesServiceSpy },
                { provide: GameMapService, useValue: gameMapServiceSpy },
                { provide: NavigationService, useValue: navigationServiceSpy },
                { provide: NotificationService, useValue: notificationServiceSpy },
            ],
        })
            .overrideComponent(JoinPageComponent, {
                set: { imports: [], schemas: [NO_ERRORS_SCHEMA] },
            })
            .compileComponents();

        fixture = TestBed.createComponent(JoinPageComponent);
        component = fixture.componentInstance;
    });

    it('should create', () => {
        fixture.detectChanges();
        expect(component).toBeTruthy();
    });

    describe('ngOnInit', () => {
        it('should call loadGames on init', () => {
            fixture.detectChanges();
            expect(gamesServiceSpy.getAllGames).toHaveBeenCalledTimes(1);
        });

        it('should reload games each time onAvailableGamesUpdated$ emits', () => {
            fixture.detectChanges();
            availableGamesUpdated$.next();
            availableGamesUpdated$.next();
            expect(gamesServiceSpy.getAllGames).toHaveBeenCalledTimes(EXPECTED_API_CALLS);
        });
    });

    describe('loadGames', () => {
        it('should set games to empty array when response is an empty list', () => {
            gamesServiceSpy.getAllGames.and.returnValue(of([]));
            fixture.detectChanges();
            expect(component['games']()).toEqual([]);
        });

        it('should set games to empty array when data is null', () => {
            gamesServiceSpy.getAllGames.and.returnValue(of(null as unknown as GameInfo[]));
            fixture.detectChanges();
            expect(component['games']()).toEqual([]);
        });

        it('should set games to empty array, show popup, and go home on error', () => {
            gamesServiceSpy.getAllGames.and.returnValue(throwError(() => new Error('network error')));
            fixture.detectChanges();
            expect(component['games']()).toEqual([]);
            expect(notificationServiceSpy.show).toHaveBeenCalledWith(MAP_LOADING_ERROR_MESSAGE);
            expect(navigationServiceSpy.goHome).toHaveBeenCalled();
        });

        it('should not navigate home on success', () => {
            gamesServiceSpy.getAllGames.and.returnValue(of([]));
            fixture.detectChanges();
            expect(navigationServiceSpy.goHome).not.toHaveBeenCalled();
        });
    });

    describe('isJoinableGame (via loadGames filter)', () => {
        it('should include a game that is not started, not full', () => {
            const game = makeGame();
            gamesServiceSpy.getAllGames.and.returnValue(of([game]));
            fixture.detectChanges();
            expect(component['games']()).toEqual([game]);
        });

        it('should exclude a started game', () => {
            gamesServiceSpy.getAllGames.and.returnValue(of([makeGame({ isStarted: true })]));
            fixture.detectChanges();
            expect(component['games']()).toEqual([]);
        });

        it('should exclude a game at max capacity', () => {
            gamesServiceSpy.getAllGames.and.returnValue(of([makeGame({ players: [{}, {}, {}, {}] as Player[], maxPlayers: 4 })]));
            fixture.detectChanges();
            expect(component['games']()).toEqual([]);
        });

        it('should include a game with one slot remaining', () => {
            const game = makeGame({ players: [{}, {}, {}] as Player[], maxPlayers: 4 });
            gamesServiceSpy.getAllGames.and.returnValue(of([game]));
            fixture.detectChanges();
            expect(component['games']()).toEqual([game]);
        });

        it('should filter multiple games correctly', () => {
            const joinable = makeGame({ id: 'g1' });
            const started = makeGame({ id: 'g2', isStarted: true });
            const full = makeGame({ id: 'g3', players: [{}, {}, {}, {}] as Player[], maxPlayers: 4 });
            gamesServiceSpy.getAllGames.and.returnValue(of([joinable, started, full]));
            fixture.detectChanges();
            expect(component['games']()).toEqual([joinable]);
        });
    });

    describe('joinGame', () => {
        it('should navigate to the player page with the given gameId', () => {
            fixture.detectChanges();
            component['joinGame']('game-42');
            expect(navigationServiceSpy.goToPlayerPage).toHaveBeenCalledWith({ gameId: 'game-42' });
        });
    });

    describe('getImageUrl', () => {
        it('should return the url as is if it starts with http', () => {
            fixture.detectChanges();
            expect(component['getImageUrl'](makeGame({ gameMap: { previewUrl: 'http://cdn/img.png' } as GameMap }))).toBe('http://cdn/img.png');
        });

        it('should prepend socketUrl if the url does not start with http', () => {
            fixture.detectChanges();
            expect(component['getImageUrl'](makeGame({ gameMap: { previewUrl: '/preview.png' } as GameMap }))).toBe(`${environment.socketUrl}/preview.png`);
        });

        it('should return empty string if no previewUrl is available', () => {
            fixture.detectChanges();
            expect(component['getImageUrl'](makeGame({ gameMap: { previewUrl: '' } as GameMap }))).toBe('');
        });
    });

    describe('onGameHover', () => {
        it('should set hoveredGame to the provided gameId', () => {
            fixture.detectChanges();
            component['onGameHover']('game-7');
            expect(component['hoveredGame']()).toBe('game-7');
        });

        it('should overwrite the previously hovered game', () => {
            fixture.detectChanges();
            component['onGameHover']('game-1');
            component['onGameHover']('game-2');
            expect(component['hoveredGame']()).toBe('game-2');
        });
    });

    describe('onGameLeave', () => {
        it('should reset hoveredGame to null', () => {
            fixture.detectChanges();
            component['hoveredGame'].set('game-1');
            component['onGameLeave']();
            expect(component['hoveredGame']()).toBeNull();
        });
    });
});

