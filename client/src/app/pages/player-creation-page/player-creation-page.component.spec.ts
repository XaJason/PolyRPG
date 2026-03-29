/* eslint-disable max-lines -- Exhaustive class unit testing for joiner mode */
/**
 * TESTING STRATEGY (SPRINT 2)
 * Verifies PlayerCreationPageComponent in isolation for Joiner mode (gameId in
 * query params): real-time avatar tracking, avatar
 * selection guards, name validation, stat/bonus selection, stat-array generation,
 * random-player generation, character validity checks, join game flow with
 * navigation and error handling, and avatar release on page exit.
 * All injected services are replaced with spies so no real HTTP, WebSocket, or
 * navigation calls are made. DestroyRef is mocked to satisfy Angular DI while keeping
 * takeUntilDestroyed subscriptions alive for the duration of each test.
 *
 * EDGE CASES:
 * - Avatar release when none selected (avatarIndex < MIN_AVATAR_ID): must be skipped
 *   to avoid releasing an invalid index on early page exit.
 * - Player absent from game response: the component must show a popup and redirect home
 *   instead of crashing on undefined (race-condition between join and game mutation).
 * - API error with unknown ErrorType: must display the fallback message rather than
 *   undefined when the server returns an unrecognised error code.
 * - hasCreatedOrJoined guard: game-state change popup must be suppressed once the
 *   player has already successfully joined to prevent spurious lock notifications.
 * - generateRandomPlayer with all avatars taken: must not call selectAvatar to avoid
 *   picking an unavailable slot.
 *
 * AI USAGE DECLARATION:
 * - Header comments
 * - Tests
 */

import { HttpErrorResponse } from '@angular/common/http';
import { DestroyRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import {
    GAME_STARTED_KICK_MESSAGE,
    MIN_AVATAR_ID,
    PLAYER_CREATION_ERROR_MESSAGES,
    PLAYER_CREATION_FALLBACK_ERROR_MESSAGE,
    PLAYER_NOT_FOUND_MESSAGE,
} from '@app/constants/player-creation.constants';
import { BonusAttribute } from '@app/enums/bonus-attribute.enum';
import { HttpStatus } from '@app/enums/http-status.enum';
import { AvatarSelectionService } from '@app/services/avatar-selection/avatar-selection.service';
import { GameService } from '@app/services/game/game.service';
import { LobbyService } from '@app/services/lobby/lobby.service';
import { NavigationService } from '@app/services/navigation/navigation.service';
import { PlayerService } from '@app/services/player/player.service';
import { PopupMessageService } from '@app/services/popup-message/popup-message.service';
import { SessionLeaveService } from '@app/services/session-leave/session-leave.service';
import { SocketService } from '@app/services/socket/socket.service';
import { MAX_PLAYER_NAME_LENGTH, MAX_PLAYER_STAT_VALUE, MIN_PLAYER_NAME_LENGTH } from '@common/constants';
import { ErrorType } from '@common/enum/error-type.enum';
import { GameStyle } from '@common/enum/game-style.enum';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { GameInfo } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { EMPTY, Subject, of, throwError } from 'rxjs';
import { PlayerCreationPageComponent } from './player-creation-page.component';

// ── Avatar index constants ────────────────────────────────────────────────
const VALID_AVATAR_INDEX_1 = 1;
const VALID_AVATAR_INDEX_2 = 2;
const VALID_AVATAR_INDEX_3 = 3;
const VALID_AVATAR_INDEX_4 = 4;
const VALID_AVATAR_INDEX_5 = 5;
const OUT_OF_BOUNDS_AVATAR_INDEX = 99;

// ── Game/player shape constants ───────────────────────────────────────────
const MOCK_GAME_ID = 'game-1';
const MOCK_PLAYER_ID = 'p1';
const FULL_GAME_MAX_PLAYERS = 4;

// ── Stat array test constants ─────────────────────────────────────────────
const MOCK_STAT_VALUE = 4;
const MOCK_STAT_MAX = 6;

// ── Name validation constants ─────────────────────────────────────────────
const VALID_USERNAME = 'ValidUser1';
const INVALID_USERNAME_CHARS = 'user@name!';

const makePlayer = (id: string): Player => ({ id }) as Player;
const makeGame = (players: Player[] = []): GameInfo => ({ id: MOCK_GAME_ID, players }) as GameInfo;

// ─────────────────────────────────────────────────────────────────────────────
// JOINER MODE
// ─────────────────────────────────────────────────────────────────────────────
describe('PlayerCreationPageComponent', () => {
    let component: PlayerCreationPageComponent;
    let navigationServiceSpy: jasmine.SpyObj<NavigationService>;
    let gameServiceSpy: jasmine.SpyObj<GameService>;
    let avatarSelectionServiceSpy: jasmine.SpyObj<AvatarSelectionService>;
    let playerServiceSpy: jasmine.SpyObj<PlayerService>;
    let lobbyServiceSpy: jasmine.SpyObj<LobbyService>;
    let popupMessageServiceSpy: jasmine.SpyObj<PopupMessageService>;
    let sessionLeaveServiceSpy: jasmine.SpyObj<SessionLeaveService>;
    let socketServiceSpy: jasmine.SpyObj<SocketService>;
    let destroyRefSpy: jasmine.SpyObj<DestroyRef>;
    let takenAvatars$: Subject<number[]>;
    let onClosedGame$: Subject<{ reason: string }>;
    let onGameStateChanged$: Subject<{ game: Partial<GameInfo> }>;

    beforeEach(() => {
        takenAvatars$ = new Subject<number[]>();
        onClosedGame$ = new Subject<{ reason: string }>();
        onGameStateChanged$ = new Subject<{ game: Partial<GameInfo> }>();

        destroyRefSpy = jasmine.createSpyObj('DestroyRef', ['onDestroy'], { destroyed: false });
        navigationServiceSpy = jasmine.createSpyObj('NavigationService', ['goToLobby', 'goHome']);
        gameServiceSpy = jasmine.createSpyObj('GameService', ['addPlayerToGame', 'getGameById'], { onClosedGame$, onGameStateChanged$ });
        avatarSelectionServiceSpy = jasmine.createSpyObj('AvatarSelectionService', ['connect', 'disconnect', 'takeAvatar', 'releaseAvatar'], {
            takenAvatars$,
        });
        playerServiceSpy = jasmine.createSpyObj('PlayerService', ['setPlayer']);
        lobbyServiceSpy = jasmine.createSpyObj('LobbyService', ['setLobby']);
        popupMessageServiceSpy = jasmine.createSpyObj('PopupMessageService', ['showPopup']);
        sessionLeaveServiceSpy = jasmine.createSpyObj('SessionLeaveService', ['leaveToHome']);
        socketServiceSpy = jasmine.createSpyObj('SocketService', ['join', 'bindToSubject'], { isConnected$: EMPTY });

        TestBed.configureTestingModule({
            providers: [
                PlayerCreationPageComponent,
                {
                    provide: ActivatedRoute,
                    useValue: {
                        snapshot: {
                            queryParamMap: {
                                get: (key: string) => (key === 'gameId' ? MOCK_GAME_ID : null),
                            },
                        },
                    },
                },
                { provide: NavigationService, useValue: navigationServiceSpy },
                { provide: GameService, useValue: gameServiceSpy },
                { provide: AvatarSelectionService, useValue: avatarSelectionServiceSpy },
                { provide: PlayerService, useValue: playerServiceSpy },
                { provide: LobbyService, useValue: lobbyServiceSpy },
                { provide: PopupMessageService, useValue: popupMessageServiceSpy },
                { provide: SessionLeaveService, useValue: sessionLeaveServiceSpy },
                { provide: SocketService, useValue: socketServiceSpy },
                { provide: DestroyRef, useValue: destroyRefSpy },
            ],
        });

        component = TestBed.inject(PlayerCreationPageComponent);
        component.ngOnInit();
    });

    it('should be identified as a joiner', () => {
        expect(component['isJoiner']).toBeTrue();
    });

    it('should connect to the avatar selection service with the gameId on init', () => {
        expect(avatarSelectionServiceSpy.connect).toHaveBeenCalledOnceWith(MOCK_GAME_ID);
    });

    // ── Real-time avatar list updates ─────────────────────────────────────
    describe('Real-time avatar list updates', () => {
        it('should populate takenAvatars when the socket emits a new list', () => {
            takenAvatars$.next([VALID_AVATAR_INDEX_1, VALID_AVATAR_INDEX_2, VALID_AVATAR_INDEX_3]);
            expect(component['takenAvatars'].has(VALID_AVATAR_INDEX_1)).toBeTrue();
            expect(component['takenAvatars'].has(VALID_AVATAR_INDEX_2)).toBeTrue();
            expect(component['takenAvatars'].has(VALID_AVATAR_INDEX_3)).toBeTrue();
        });

        it('should replace takenAvatars entirely on each new emission (avatar freed by another player)', () => {
            takenAvatars$.next([VALID_AVATAR_INDEX_1, VALID_AVATAR_INDEX_2]);
            takenAvatars$.next([VALID_AVATAR_INDEX_3]);
            expect(component['takenAvatars'].has(VALID_AVATAR_INDEX_1)).toBeFalse();
            expect(component['takenAvatars'].has(VALID_AVATAR_INDEX_2)).toBeFalse();
            expect(component['takenAvatars'].has(VALID_AVATAR_INDEX_3)).toBeTrue();
        });

        it('should mark a taken avatar as unavailable', () => {
            component['takenAvatars'].add(VALID_AVATAR_INDEX_5);
            expect(component['isAvatarUnavailable'](VALID_AVATAR_INDEX_5)).toBeTrue();
        });

        it('should not block the currently selected avatar even if it appears in takenAvatars', () => {
            component['currentStats'].avatarIndex = VALID_AVATAR_INDEX_4;
            component['takenAvatars'].add(VALID_AVATAR_INDEX_4);
            expect(component['isAvatarUnavailable'](VALID_AVATAR_INDEX_4)).toBeFalse();
        });

        it('should not block an avatar that is not taken', () => {
            expect(component['isAvatarUnavailable'](OUT_OF_BOUNDS_AVATAR_INDEX)).toBeFalse();
        });
    });

    // ── Avatar selection ──────────────────────────────────────────────────
    describe('Avatar selection', () => {
        it('should call takeAvatar on the service when selecting a new avatar', () => {
            component['selectAvatar'](VALID_AVATAR_INDEX_2);
            expect(avatarSelectionServiceSpy.takeAvatar).toHaveBeenCalledOnceWith(VALID_AVATAR_INDEX_2);
        });

        it('should release the previous avatar before taking the new one', () => {
            component['currentStats'].avatarIndex = MIN_AVATAR_ID;
            component['selectAvatar'](MIN_AVATAR_ID + 1);
            expect(avatarSelectionServiceSpy.releaseAvatar).toHaveBeenCalledWith(MIN_AVATAR_ID);
            expect(avatarSelectionServiceSpy.takeAvatar).toHaveBeenCalledWith(MIN_AVATAR_ID + 1);
        });

        it('should not release if no avatar was previously selected (avatarIndex < MIN_AVATAR_ID)', () => {
            component['currentStats'].avatarIndex = MIN_AVATAR_ID - 1;
            component['selectAvatar'](VALID_AVATAR_INDEX_2);
            expect(avatarSelectionServiceSpy.releaseAvatar).not.toHaveBeenCalled();
        });

        it('should not select an unavailable avatar', () => {
            component['takenAvatars'].add(VALID_AVATAR_INDEX_5);
            const before = component['currentStats'].avatarIndex;
            component['selectAvatar'](VALID_AVATAR_INDEX_5);
            expect(component['currentStats'].avatarIndex).toBe(before);
            expect(avatarSelectionServiceSpy.takeAvatar).not.toHaveBeenCalled();
        });

        it('should not re-select the currently selected avatar', () => {
            component['currentStats'].avatarIndex = MIN_AVATAR_ID;
            component['selectAvatar'](MIN_AVATAR_ID);
            expect(avatarSelectionServiceSpy.takeAvatar).not.toHaveBeenCalled();
            expect(avatarSelectionServiceSpy.releaseAvatar).not.toHaveBeenCalled();
        });
    });

    // ── selectBonus ───────────────────────────────────────────────────────
    describe('selectBonus', () => {
        it('applies a +2 bonus to the selected attribute', () => {
            const base = component['baseSpecs'].health;
            component['selectedBonus'] = null;
            component['selectBonus'](BonusAttribute.Health);
            expect(component['currentStats'].specs.health).toBe(base + 2);
        });

        it('resets the previously bonused attribute when switching', () => {
            component['selectedBonus'] = null;
            component['selectBonus'](BonusAttribute.Health);
            component['selectBonus'](BonusAttribute.Speed);
            expect(component['currentStats'].specs.health).toBe(component['baseSpecs'].health);
            expect(component['currentStats'].specs.speed).toBe(component['baseSpecs'].speed + 2);
        });
    });

    // ── selectGameStyle ───────────────────────────────────────────────────
    describe('selectGameStyle', () => {
        it('updates stats.style to Offensive', () => {
            component['selectGameStyle'](GameStyle.Offensive);
            expect(component['currentStats'].specs.style).toBe(GameStyle.Offensive);
        });

        it('updates stats.style to Defensive', () => {
            component['selectGameStyle'](GameStyle.Defensive);
            expect(component['currentStats'].specs.style).toBe(GameStyle.Defensive);
        });
    });

    // ── validateUsername ──────────────────────────────────────────────────
    describe('validateUsername', () => {
        it('sets an error for an empty name', () => {
            component['currentStats'].name = '';
            component['validateUsername']();
            expect(component['usernameError']).not.toBe('');
        });

        it('sets an error for a whitespace-only name', () => {
            component['currentStats'].name = '   ';
            component['validateUsername']();
            expect(component['usernameError']).not.toBe('');
        });

        it('sets an error for a name shorter than the minimum length', () => {
            component['currentStats'].name = 'A'.repeat(MIN_PLAYER_NAME_LENGTH - 1);
            component['validateUsername']();
            expect(component['usernameError']).not.toBe('');
        });

        it('sets an error for a name longer than the maximum length', () => {
            component['currentStats'].name = 'A'.repeat(MAX_PLAYER_NAME_LENGTH + 1);
            component['validateUsername']();
            expect(component['usernameError']).not.toBe('');
        });

        it('sets an error for a name with invalid characters', () => {
            component['currentStats'].name = INVALID_USERNAME_CHARS;
            component['validateUsername']();
            expect(component['usernameError']).not.toBe('');
        });

        it('clears usernameError for a valid name', () => {
            component['currentStats'].name = VALID_USERNAME;
            component['validateUsername']();
            expect(component['usernameError']).toBe('');
        });
    });

    // ── getStatArray ──────────────────────────────────────────────────────
    describe('getStatArray', () => {
        it('returns an array whose length equals maxValue', () => {
            const result = component['getStatArray'](MOCK_STAT_VALUE, 'health', MOCK_STAT_MAX);
            expect(result.length).toBe(MOCK_STAT_MAX);
        });

        it('fills exactly value segments when no bonus applies to the attribute', () => {
            component['selectedBonus'] = BonusAttribute.Speed;
            const result = component['getStatArray'](MOCK_STAT_VALUE, 'health', MOCK_STAT_MAX);
            expect(result.filter((s) => s.isFilled).length).toBe(MOCK_STAT_VALUE);
            expect(result.filter((s) => s.isBonus).length).toBe(0);
        });

        it('marks the last 2 filled segments as bonus when the attribute matches selectedBonus', () => {
            component['selectedBonus'] = BonusAttribute.Health;
            const result = component['getStatArray'](MOCK_STAT_VALUE, 'health', MOCK_STAT_MAX);
            expect(result.filter((s) => s.isBonus && s.isFilled).length).toBe(2);
            expect(result.filter((s) => s.isFilled && !s.isBonus).length).toBe(MOCK_STAT_VALUE - 2);
        });

        it('returns all unfilled segments when value is 0', () => {
            const result = component['getStatArray'](0, 'health', MOCK_STAT_MAX);
            expect(result.every((s) => !s.isFilled)).toBeTrue();
        });

        it('uses MAX_PLAYER_STAT_VALUE as default maxValue', () => {
            const result = component['getStatArray'](MOCK_STAT_VALUE, 'health');
            expect(result.length).toBe(MAX_PLAYER_STAT_VALUE);
        });
    });

    // ── generateRandomPlayer ──────────────────────────────────────────────
    describe('generateRandomPlayer', () => {
        it('sets a non-empty name', () => {
            component['generateRandomPlayer']();
            expect(component['currentStats'].name.trim().length).toBeGreaterThan(0);
        });

        it('clears usernameError', () => {
            component['usernameError'] = 'some error';
            component['generateRandomPlayer']();
            expect(component['usernameError']).toBe('');
        });

        it('selects an available avatar', () => {
            const freeAvatar = VALID_AVATAR_INDEX_3;
            component['avatars'].forEach((id) => {
                if (id !== freeAvatar) component['takenAvatars'].add(id);
            });
            avatarSelectionServiceSpy.takeAvatar.calls.reset();
            component['generateRandomPlayer']();
            expect(avatarSelectionServiceSpy.takeAvatar).toHaveBeenCalledWith(freeAvatar);
        });

        it('does not call takeAvatar when all avatars are taken', () => {
            component['avatars'].forEach((id) => component['takenAvatars'].add(id));
            avatarSelectionServiceSpy.takeAvatar.calls.reset();
            component['generateRandomPlayer']();
            expect(avatarSelectionServiceSpy.takeAvatar).not.toHaveBeenCalled();
        });
    });

    // ── isCharacterValid ──────────────────────────────────────────────────
    describe('isCharacterValid', () => {
        beforeEach(() => {
            component['currentStats'].name = VALID_USERNAME;
            component['currentStats'].avatarIndex = MIN_AVATAR_ID;
            component['currentStats'].specs.style = GameStyle.Offensive;
            component['usernameError'] = '';
        });

        it('returns true when all required fields are valid', () => {
            expect(component['isCharacterValid']()).toBeTrue();
        });

        it('returns false when no avatar is selected (avatarIndex <= 0)', () => {
            component['currentStats'].avatarIndex = 0;
            expect(component['isCharacterValid']()).toBeFalse();
        });

        it('returns false when the trimmed name is empty', () => {
            component['currentStats'].name = '   ';
            expect(component['isCharacterValid']()).toBeFalse();
        });

        it('returns false when usernameError is non-empty', () => {
            component['usernameError'] = 'some error';
            expect(component['isCharacterValid']()).toBeFalse();
        });
    });

    // ── Locked game notification ──────────────────────────────────────────
    describe('Locked game notification', () => {
        it('should leave to home with the lock reason when onClosedGame$ emits', () => {
            onClosedGame$.next({ reason: 'La partie a été verrouillée' });
            expect(sessionLeaveServiceSpy.leaveToHome).toHaveBeenCalledOnceWith('La partie a été verrouillée');
        });

        it('should leave to home for any reason string emitted', () => {
            onClosedGame$.next({ reason: 'Hôte a quitté la partie' });
            expect(sessionLeaveServiceSpy.leaveToHome).toHaveBeenCalledWith('Hôte a quitté la partie');
        });

        it('should leave to home when GameStateChanged emits a started game', () => {
            onGameStateChanged$.next({ game: { isStarted: true, players: [], maxPlayers: FULL_GAME_MAX_PLAYERS } });
            expect(sessionLeaveServiceSpy.leaveToHome).toHaveBeenCalledWith(GAME_STARTED_KICK_MESSAGE);
        });

        it('should lock the page state when GameStateChanged emits a full game', () => {
            onGameStateChanged$.next({
                game: {
                    isStarted: false,
                    players: [makePlayer('1'), makePlayer('2'), makePlayer('3'), makePlayer('4')],
                    maxPlayers: FULL_GAME_MAX_PLAYERS,
                },
            });
            expect(component['isLocked']()).toBeTrue();
            expect(popupMessageServiceSpy.showPopup).not.toHaveBeenCalled();
            expect(sessionLeaveServiceSpy.leaveToHome).not.toHaveBeenCalled();
        });

        it('should set lock state and reset when the game unlocks', () => {
            const lockedState = {
                game: {
                    isStarted: false,
                    players: [makePlayer('1'), makePlayer('2'), makePlayer('3'), makePlayer('4')],
                    maxPlayers: FULL_GAME_MAX_PLAYERS,
                },
            };
            const unlockedState = {
                game: { isStarted: false, players: [makePlayer('1')], maxPlayers: FULL_GAME_MAX_PLAYERS },
            };
            onGameStateChanged$.next(lockedState);
            expect(component['isLocked']()).toBeTrue();

            onGameStateChanged$.next(unlockedState);
            expect(component['isLocked']()).toBeFalse();

            onGameStateChanged$.next(lockedState);
            expect(component['isLocked']()).toBeTrue();
        });

        it('should NOT show a popup if the player is currently joining', () => {
            component['isJoining'].set(true);
            onGameStateChanged$.next({
                game: {
                    isStarted: false,
                    players: [makePlayer('1'), makePlayer('2'), makePlayer('3'), makePlayer('4')],
                    maxPlayers: FULL_GAME_MAX_PLAYERS,
                },
            });
            expect(popupMessageServiceSpy.showPopup).not.toHaveBeenCalled();
        });

        it('should NOT show a popup if the player has already joined', () => {
            component['hasCreatedOrJoined'] = true;
            onGameStateChanged$.next({
                game: {
                    isStarted: false,
                    players: [makePlayer('1'), makePlayer('2'), makePlayer('3'), makePlayer('4')],
                    maxPlayers: FULL_GAME_MAX_PLAYERS,
                },
            });
            expect(popupMessageServiceSpy.showPopup).not.toHaveBeenCalled();
        });

        it('should call leaveToHome for a started game even when hasCreatedOrJoined is true', () => {
            component['hasCreatedOrJoined'] = true;
            onGameStateChanged$.next({ game: { isStarted: true, players: [], maxPlayers: FULL_GAME_MAX_PLAYERS } });
            expect(sessionLeaveServiceSpy.leaveToHome).toHaveBeenCalledWith(GAME_STARTED_KICK_MESSAGE);
        });

        it('should call leaveToHome for a started game even when isJoining is true', () => {
            component['isJoining'].set(true);
            onGameStateChanged$.next({ game: { isStarted: true, players: [], maxPlayers: FULL_GAME_MAX_PLAYERS } });
            expect(sessionLeaveServiceSpy.leaveToHome).toHaveBeenCalledWith(GAME_STARTED_KICK_MESSAGE);
        });

        it('should not change isLocked when the same lock state is emitted twice consecutively', () => {
            const lockedState = {
                game: {
                    isStarted: false,
                    players: [makePlayer('1'), makePlayer('2'), makePlayer('3'), makePlayer('4')],
                    maxPlayers: FULL_GAME_MAX_PLAYERS,
                },
            };
            onGameStateChanged$.next(lockedState);
            expect(component['isLocked']()).toBeTrue();

            onGameStateChanged$.next(lockedState);
            expect(component['isLocked']()).toBeTrue();
            expect(popupMessageServiceSpy.showPopup).not.toHaveBeenCalled();
        });
    });

    // ── Join and redirect ─────────────────────────────────────────────────
    describe('Join and redirect', () => {
        beforeEach(() => {
            component['currentStats'].name = 'ValidName';
            component['currentStats'].avatarIndex = MIN_AVATAR_ID;
            component['currentStats'].specs.style = GameStyle.Offensive;
            component['usernameError'] = '';
        });

        it('should call addPlayerToGame with the gameId and current player stats', () => {
            gameServiceSpy.addPlayerToGame.and.returnValue(of(makePlayer(MOCK_PLAYER_ID)));
            gameServiceSpy.getGameById.and.returnValue(of(makeGame([makePlayer(MOCK_PLAYER_ID)])));
            component['joinGame']();
            expect(gameServiceSpy.addPlayerToGame).toHaveBeenCalledWith(MOCK_GAME_ID, component['currentStats']);
        });

        it('should set the player, set the lobby, and join socket rooms on success', () => {
            const player = makePlayer(MOCK_PLAYER_ID);
            const game = makeGame([player]);
            gameServiceSpy.addPlayerToGame.and.returnValue(of(player));
            gameServiceSpy.getGameById.and.returnValue(of(game));
            component['joinGame']();
            expect(playerServiceSpy.setPlayer).toHaveBeenCalledWith(player);
            expect(lobbyServiceSpy.setLobby).toHaveBeenCalledWith(game);
            expect(socketServiceSpy.join).toHaveBeenCalledWith(SocketEvents.JoinGameRoom, {
                gameId: MOCK_GAME_ID,
                playerId: MOCK_PLAYER_ID,
            });
            expect(socketServiceSpy.join).toHaveBeenCalledWith(SocketEvents.JoinGameLobbyRoom, { gameId: MOCK_GAME_ID });
        });

        it('should navigate to the lobby (waiting view) on successful join', () => {
            gameServiceSpy.addPlayerToGame.and.returnValue(of(makePlayer(MOCK_PLAYER_ID)));
            gameServiceSpy.getGameById.and.returnValue(of(makeGame([makePlayer(MOCK_PLAYER_ID)])));
            component['joinGame']();
            expect(navigationServiceSpy.goToLobby).toHaveBeenCalledWith(MOCK_GAME_ID);
        });

        it('should show PLAYER_NOT_FOUND_MESSAGE and go home if player is absent from the game response', () => {
            gameServiceSpy.addPlayerToGame.and.returnValue(of(makePlayer(MOCK_PLAYER_ID)));
            gameServiceSpy.getGameById.and.returnValue(of(makeGame([])));
            component['joinGame']();
            expect(popupMessageServiceSpy.showPopup).toHaveBeenCalledWith(PLAYER_NOT_FOUND_MESSAGE);
            expect(navigationServiceSpy.goHome).toHaveBeenCalled();
        });

        it('should show the mapped error message for a known API error type', () => {
            const err = new HttpErrorResponse({ error: { type: ErrorType.Conflict }, status: HttpStatus.Conflict });
            gameServiceSpy.addPlayerToGame.and.returnValue(throwError(() => err));
            component['joinGame']();
            expect(popupMessageServiceSpy.showPopup).toHaveBeenCalledWith(PLAYER_CREATION_ERROR_MESSAGES[ErrorType.Conflict]);
        });

        it('should show the fallback error message for an unknown error type', () => {
            const err = new HttpErrorResponse({ error: { type: 'UNKNOWN' }, status: HttpStatus.InternalServerError });
            gameServiceSpy.addPlayerToGame.and.returnValue(throwError(() => err));
            component['joinGame']();
            expect(popupMessageServiceSpy.showPopup).toHaveBeenCalledWith(PLAYER_CREATION_FALLBACK_ERROR_MESSAGE);
        });

        it('should not call addPlayerToGame if the character is not valid', () => {
            component['currentStats'].name = '';
            component['joinGame']();
            expect(gameServiceSpy.addPlayerToGame).not.toHaveBeenCalled();
        });

        it('should not navigate to the lobby when save fails', () => {
            const err = new HttpErrorResponse({ error: { type: ErrorType.Internal }, status: HttpStatus.InternalServerError });
            gameServiceSpy.addPlayerToGame.and.returnValue(throwError(() => err));
            component['joinGame']();
            expect(navigationServiceSpy.goToLobby).not.toHaveBeenCalled();
        });

        it('sets isJoining to true immediately when joinGame is called', () => {
            const pending$ = new Subject<Player>();
            gameServiceSpy.addPlayerToGame.and.returnValue(pending$);
            component['joinGame']();
            expect(component['isJoining']()).toBeTrue();
            pending$.complete();
        });

        it('leaves isJoining true after an API error to enable the retry modal', () => {
            const err = new HttpErrorResponse({ error: { type: ErrorType.Conflict }, status: HttpStatus.Conflict });
            gameServiceSpy.addPlayerToGame.and.returnValue(throwError(() => err));
            component['joinGame']();
            expect(component['isJoining']()).toBeTrue();
        });
    });

    // ── Exit and avatar release ───────────────────────────────────────────
    describe('Exit and avatar release', () => {
        it('should disconnect from avatar selection on destroy', () => {
            component.ngOnDestroy();
            expect(avatarSelectionServiceSpy.disconnect).toHaveBeenCalledTimes(1);
        });

        it('should release the selected avatar on destroy when the player has not yet joined', () => {
            component['currentStats'].avatarIndex = MIN_AVATAR_ID;
            component['hasCreatedOrJoined'] = false;
            component.ngOnDestroy();
            expect(avatarSelectionServiceSpy.releaseAvatar).toHaveBeenCalledOnceWith(MIN_AVATAR_ID);
        });

        it('should NOT release the avatar if the player has already successfully joined', () => {
            component['currentStats'].avatarIndex = MIN_AVATAR_ID;
            component['hasCreatedOrJoined'] = true;
            component.ngOnDestroy();
            expect(avatarSelectionServiceSpy.releaseAvatar).not.toHaveBeenCalled();
        });

        it('should NOT release the avatar if no avatar was selected (avatarIndex < MIN_AVATAR_ID)', () => {
            component['currentStats'].avatarIndex = MIN_AVATAR_ID - 1;
            component['hasCreatedOrJoined'] = false;
            component.ngOnDestroy();
            expect(avatarSelectionServiceSpy.releaseAvatar).not.toHaveBeenCalled();
        });
    });

    // ── showRetryJoinModal ────────────────────────────────────────────────
    describe('showRetryJoinModal', () => {
        it('is false by default', () => {
            expect(component['showRetryJoinModal']()).toBeFalse();
        });

        it('is false when only isJoining is true', () => {
            component['isJoining'].set(true);
            expect(component['showRetryJoinModal']()).toBeFalse();
        });

        it('is false when only isLocked is true', () => {
            component['isLocked'].set(true);
            expect(component['showRetryJoinModal']()).toBeFalse();
        });

        it('is true when both isJoining and isLocked are true', () => {
            component['isJoining'].set(true);
            component['isLocked'].set(true);
            expect(component['showRetryJoinModal']()).toBeTrue();
        });
    });
});
