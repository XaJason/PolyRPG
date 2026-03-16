/**
 * TESTING STRATEGY (SPRINT 2)
 * Verifies PlayerCreationPageComponent in Joiner mode only (gameId present in
 * query params).
 * All seven injected services are replaced with Jasmine spies so no real HTTP,
 * WebSocket, or navigation calls are made. DestroyRef is mocked to satisfy
 * Angular's DI and keep takeUntilDestroyed subscriptions alive for the duration
 * of each test without triggering real lifecycle teardown.
 *
 * EDGE CASES:
 * - Avatar release when none selected (avatarIndex < MIN_AVATAR_ID): must be
 *   skipped to avoid releasing an invalid index on early page exit.
 * - Player absent from game response: the server may return a game whose player
 *   list no longer contains the joiner (e.g. race condition); the component must
 *   show a popup and redirect home instead of crashing on undefined.
 * - API error with unknown ErrorType: must display the fallback message rather
 *   than undefined when the server returns an unrecognised error code.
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
import { AvatarSelectionService } from '@app/services/avatar-selection/avatar-selection.service';
import { GameService } from '@app/services/game/game.service';
import { LobbyService } from '@app/services/lobby/lobby.service';
import { NavigationService } from '@app/services/navigation/navigation.service';
import { PlayerService } from '@app/services/player/player.service';
import { PopupMessageService } from '@app/services/popup-message/popup-message.service';
import { SessionLeaveService } from '@app/services/session-leave/session-leave.service';
import { SocketService } from '@app/services/socket/socket.service';
import { ErrorType } from '@common/enum/error-type.enum';
import { GameStyle } from '@common/enum/game-style.enum';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { GameInfo } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { EMPTY, Subject, of, throwError } from 'rxjs';
import { PlayerCreationPageComponent } from './player-creation-page.component';

// ── Avatar index constants ───────────────────────────────────────────────
const VALID_AVATAR_INDEX_1 = 1;
const VALID_AVATAR_INDEX_2 = 2;
const VALID_AVATAR_INDEX_3 = 3;
const VALID_AVATAR_INDEX_4 = 4;
const VALID_AVATAR_INDEX_5 = 5;
const OUT_OF_BOUNDS_AVATAR_INDEX = 99;

// ── Game shape constants ─────────────────────────────────────────────────
const FULL_GAME_MAX_PLAYERS = 4;

const makePlayer = (id: string): Player => ({ id }) as Player;
const makeGame = (players: Player[] = []): GameInfo => ({ id: 'game-1', players }) as GameInfo;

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

        destroyRefSpy = jasmine.createSpyObj<DestroyRef>('DestroyRef', ['onDestroy'], { destroyed: false });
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
                                get: (key: string) => (key === 'gameId' ? 'game-1' : null),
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
        expect(avatarSelectionServiceSpy.connect).toHaveBeenCalledOnceWith('game-1');
    });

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

    describe('Avatar selection', () => {
        it('should call takeAvatar on the service when selecting a new avatar', () => {
            component['selectAvatar'](2);
            expect(avatarSelectionServiceSpy.takeAvatar).toHaveBeenCalledOnceWith(2);
        });

        it('should release the previous avatar before taking the new one', () => {
            component['currentStats'].avatarIndex = MIN_AVATAR_ID;
            component['selectAvatar'](MIN_AVATAR_ID + 1);
            expect(avatarSelectionServiceSpy.releaseAvatar).toHaveBeenCalledWith(MIN_AVATAR_ID);
            expect(avatarSelectionServiceSpy.takeAvatar).toHaveBeenCalledWith(MIN_AVATAR_ID + 1);
        });

        it('should not release if no avatar was previously selected (avatarIndex < MIN_AVATAR_ID)', () => {
            component['currentStats'].avatarIndex = MIN_AVATAR_ID - 1;
            component['selectAvatar'](2);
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
    });

    describe('Join and redirect', () => {
        beforeEach(() => {
            component['currentStats'].name = 'ValidName';
            component['currentStats'].avatarIndex = MIN_AVATAR_ID;
            component['currentStats'].stats.style = GameStyle.Offensive;
            component['usernameError'] = '';
        });

        it('should call addPlayerToGame with the gameId and current player stats', () => {
            gameServiceSpy.addPlayerToGame.and.returnValue(of(makePlayer('p1')));
            gameServiceSpy.getGameById.and.returnValue(of(makeGame([makePlayer('p1')])));
            component['joinGame']();
            expect(gameServiceSpy.addPlayerToGame).toHaveBeenCalledWith('game-1', component['currentStats']);
        });

        it('should set the player, set the lobby, and join socket rooms on success', () => {
            const player = makePlayer('p1');
            const game = makeGame([player]);
            gameServiceSpy.addPlayerToGame.and.returnValue(of(player));
            gameServiceSpy.getGameById.and.returnValue(of(game));
            component['joinGame']();
            expect(playerServiceSpy.setPlayer).toHaveBeenCalledWith(player);
            expect(lobbyServiceSpy.setLobby).toHaveBeenCalledWith(game);
            expect(socketServiceSpy.join).toHaveBeenCalledWith(SocketEvents.JoinGameRoom, {
                gameId: 'game-1',
                playerId: 'p1',
            });
            expect(socketServiceSpy.join).toHaveBeenCalledWith(SocketEvents.JoinGameLobbyRoom, { gameId: 'game-1' });
        });

        it('should navigate to the lobby (waiting view) on successful join', () => {
            gameServiceSpy.addPlayerToGame.and.returnValue(of(makePlayer('p1')));
            gameServiceSpy.getGameById.and.returnValue(of(makeGame([makePlayer('p1')])));
            component['joinGame']();
            expect(navigationServiceSpy.goToLobby).toHaveBeenCalledWith('game-1');
        });

        it('should show PLAYER_NOT_FOUND_MESSAGE and go home if player is absent from the game response', () => {
            gameServiceSpy.addPlayerToGame.and.returnValue(of(makePlayer('p1')));
            gameServiceSpy.getGameById.and.returnValue(of(makeGame([])));
            component['joinGame']();
            expect(popupMessageServiceSpy.showPopup).toHaveBeenCalledWith(PLAYER_NOT_FOUND_MESSAGE);
            expect(navigationServiceSpy.goHome).toHaveBeenCalled();
        });

        it('should show the mapped error message for a known API error type', () => {
            const err = new HttpErrorResponse({ error: { type: ErrorType.Conflict }, status: 409 });
            gameServiceSpy.addPlayerToGame.and.returnValue(throwError(() => err));
            component['joinGame']();
            expect(popupMessageServiceSpy.showPopup).toHaveBeenCalledWith(PLAYER_CREATION_ERROR_MESSAGES[ErrorType.Conflict]);
        });

        it('should show the fallback error message for an unknown error type', () => {
            const err = new HttpErrorResponse({ error: { type: 'UNKNOWN' }, status: 500 });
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
            const err = new HttpErrorResponse({ error: { type: ErrorType.Internal }, status: 500 });
            gameServiceSpy.addPlayerToGame.and.returnValue(throwError(() => err));
            component['joinGame']();
            expect(navigationServiceSpy.goToLobby).not.toHaveBeenCalled();
        });
    });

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
});
