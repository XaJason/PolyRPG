/**
 * TESTING STRATEGY (SPRINT 2)
 * Verifies AvatarSelectionService logic in isolation: socket room joining,
 * real-time takenAvatars state management, avatar take/release flow, and cleanup.
 * SocketService is replaced with a Jasmine spy so no real WebSocket connections
 * are made. DestroyRef is mocked to satisfy Angular's DI without triggering
 * real lifecycle teardown. Internal private subjects are accessed via bracket
 * notation to simulate incoming socket payloads without depending on SocketService
 * binding behaviour.
 *
 * CORE SCENARIOS:
 * - joinLobbyRoom when already connected: emits JoinGameLobbyRoom immediately
 *   and still subscribes to future reconnections.
 * - joinLobbyRoom when not connected: does not emit immediately and waits for
 *   the next isConnected$ true emission.
 *
 * EDGE CASES:
 * - connect() called twice: must call disconnect() first to prevent duplicate
 *   subscription handlers from accumulating across reconnections.
 * - AvatarTaken duplicate: must not add the same avatarIndex twice to the taken list.
 * - AvatarReleased absent entry: must not modify the list when the released avatar
 *   is not currently in it.
 * - takeAvatar / releaseAvatar before connect or after disconnect: must be no-ops
 *   since gameId is null.
 *
 * AI USAGE DECLARATION:
 * - Header comments
 * - Tests
 */

import { DestroyRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { SocketService } from '@app/services/socket/socket.service';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { Subject } from 'rxjs';
import { AvatarSelectionService } from './avatar-selection.service';

// ── Avatar index constants ───────────────────────────────────────────────
const VALID_AVATAR_INDEX_1 = 1;
const VALID_AVATAR_INDEX_2 = 2;
const VALID_AVATAR_INDEX_3 = 3;
const VALID_AVATAR_INDEX_7 = 7;
const OUT_OF_BOUNDS_AVATAR_INDEX = 99;

describe('AvatarSelectionService', () => {
    let service: AvatarSelectionService;
    let socketServiceSpy: jasmine.SpyObj<SocketService>;
    let destroyRefSpy: jasmine.SpyObj<DestroyRef>;
    let isConnected$: Subject<boolean>;

    beforeEach(() => {
        isConnected$ = new Subject<boolean>();

        destroyRefSpy = jasmine.createSpyObj<DestroyRef>('DestroyRef', ['onDestroy'], { destroyed: false });

        socketServiceSpy = jasmine.createSpyObj('SocketService', ['isConnected', 'emit', 'bindToSubject', 'unSubscribe'], { isConnected$ });
        socketServiceSpy.isConnected.and.returnValue(false);

        TestBed.configureTestingModule({
            providers: [
                AvatarSelectionService,
                { provide: SocketService, useValue: socketServiceSpy },
                { provide: DestroyRef, useValue: destroyRefSpy },
            ],
        });

        service = TestBed.inject(AvatarSelectionService);
    });

    describe('Service bootstrap', () => {
        it('should create', () => {
            expect(service).toBeTruthy();
        });

        it('should expose takenAvatars$ with an initial empty array', () => {
            let result: number[] | undefined;
            service.takenAvatars$.subscribe((v) => (result = v));
            expect(result).toEqual([]);
        });
    });

    describe('Connection orchestration (connect)', () => {
        it('should call disconnect() before setting up new subscriptions', () => {
            const spy = spyOn(service, 'disconnect').and.callThrough();
            service.connect('game-1');
            expect(spy).toHaveBeenCalledTimes(1);
        });

        it('should bind TakenAvatars, AvatarTaken, and AvatarReleased socket events', () => {
            service.connect('game-1');
            expect(socketServiceSpy.bindToSubject).toHaveBeenCalledWith(SocketEvents.TakenAvatars, jasmine.anything());
            expect(socketServiceSpy.bindToSubject).toHaveBeenCalledWith(SocketEvents.AvatarTaken, jasmine.anything());
            expect(socketServiceSpy.bindToSubject).toHaveBeenCalledWith(SocketEvents.AvatarReleased, jasmine.anything());
        });

        it('should emit JoinGameLobbyRoom immediately when socket is already connected', () => {
            socketServiceSpy.isConnected.and.returnValue(true);
            service.connect('game-1');
            expect(socketServiceSpy.emit).toHaveBeenCalledWith(SocketEvents.JoinGameLobbyRoom, { gameId: 'game-1' });
        });

        it('should NOT emit JoinGameLobbyRoom immediately when socket is not connected', () => {
            socketServiceSpy.isConnected.and.returnValue(false);
            service.connect('game-1');
            expect(socketServiceSpy.emit).not.toHaveBeenCalled();
        });

        it('should emit JoinGameLobbyRoom when isConnected$ emits true after connect', () => {
            socketServiceSpy.isConnected.and.returnValue(false);
            service.connect('game-1');
            isConnected$.next(true);
            expect(socketServiceSpy.emit).toHaveBeenCalledWith(SocketEvents.JoinGameLobbyRoom, { gameId: 'game-1' });
        });

        it('should NOT emit JoinGameLobbyRoom when isConnected$ emits false', () => {
            service.connect('game-1');
            isConnected$.next(false);
            expect(socketServiceSpy.emit).not.toHaveBeenCalled();
        });

        it('should reset subscriptions when called twice (no duplicate handlers)', () => {
            service.connect('game-1');
            service.connect('game-2');

            let emitCount = 0;
            service.takenAvatars$.subscribe(() => emitCount++);
            emitCount = 0; // ignore the BehaviorSubject replay

            service['takenAvatarsPayloadSubject'].next({ takenAvatars: [VALID_AVATAR_INDEX_1] });
            expect(emitCount).toBe(1); // only one handler should fire
        });

        it('should use the new gameId after reconnecting with a different gameId', () => {
            service.connect('game-1');
            service.connect('game-2');
            service.connect('game-2');
            service.takeAvatar(VALID_AVATAR_INDEX_1);
            expect(socketServiceSpy.emit).toHaveBeenCalledWith(SocketEvents.AvatarTaken, {
                gameId: 'game-2',
                avatarIndex: VALID_AVATAR_INDEX_1,
            });
        });
    });

    describe('State sync from TakenAvatars payload', () => {
        beforeEach(() => service.connect('game-1'));

        it('should update takenAvatars$ when takenAvatarsPayloadSubject emits', () => {
            let result: number[] | undefined;
            service.takenAvatars$.subscribe((v) => (result = v));

            service['takenAvatarsPayloadSubject'].next({ takenAvatars: [VALID_AVATAR_INDEX_1, VALID_AVATAR_INDEX_2, VALID_AVATAR_INDEX_3] });

            expect(result).toEqual([VALID_AVATAR_INDEX_1, VALID_AVATAR_INDEX_2, VALID_AVATAR_INDEX_3]);
        });

        it('should replace the entire list on each payload emission', () => {
            let result: number[] | undefined;
            service.takenAvatars$.subscribe((v) => (result = v));

            service['takenAvatarsPayloadSubject'].next({ takenAvatars: [VALID_AVATAR_INDEX_1, VALID_AVATAR_INDEX_2] });
            service['takenAvatarsPayloadSubject'].next({ takenAvatars: [VALID_AVATAR_INDEX_3] });

            expect(result).toEqual([VALID_AVATAR_INDEX_3]);
        });

        it('should emit an empty array when payload contains no avatars', () => {
            service['takenAvatarsPayloadSubject'].next({ takenAvatars: [VALID_AVATAR_INDEX_1, VALID_AVATAR_INDEX_2] });
            service['takenAvatarsPayloadSubject'].next({ takenAvatars: [] });

            expect(service.getTakenAvatars()).toEqual([]);
        });
    });

    describe('Incremental add from AvatarTaken event', () => {
        beforeEach(() => service.connect('game-1'));

        it('should add the avatar to takenAvatars$ when it is not already present', () => {
            service['avatarTakenSubject'].next({ avatarIndex: VALID_AVATAR_INDEX_1 });
            expect(service.getTakenAvatars()).toContain(VALID_AVATAR_INDEX_1);
        });

        it('should NOT add a duplicate when the avatar is already in the list', () => {
            service['takenAvatarsPayloadSubject'].next({ takenAvatars: [VALID_AVATAR_INDEX_1] });
            service['avatarTakenSubject'].next({ avatarIndex: VALID_AVATAR_INDEX_1 });
            expect(service.getTakenAvatars().filter((i) => i === VALID_AVATAR_INDEX_1).length).toBe(1);
        });

        it('should preserve existing avatars when adding a new one', () => {
            service['takenAvatarsPayloadSubject'].next({ takenAvatars: [VALID_AVATAR_INDEX_1, VALID_AVATAR_INDEX_2] });
            service['avatarTakenSubject'].next({ avatarIndex: VALID_AVATAR_INDEX_3 });
            expect(service.getTakenAvatars()).toEqual([VALID_AVATAR_INDEX_1, VALID_AVATAR_INDEX_2, VALID_AVATAR_INDEX_3]);
        });
    });

    describe('Incremental remove from AvatarReleased event', () => {
        beforeEach(() => {
            service.connect('game-1');
            service['takenAvatarsPayloadSubject'].next({ takenAvatars: [VALID_AVATAR_INDEX_1, VALID_AVATAR_INDEX_2, VALID_AVATAR_INDEX_3] });
        });

        it('should remove the avatar from takenAvatars$ when it is present', () => {
            service['avatarReleasedSubject'].next({ avatarIndex: VALID_AVATAR_INDEX_2 });
            expect(service.getTakenAvatars()).toEqual([VALID_AVATAR_INDEX_1, VALID_AVATAR_INDEX_3]);
        });

        it('should NOT modify the list when the avatar being released is absent', () => {
            service['avatarReleasedSubject'].next({ avatarIndex: OUT_OF_BOUNDS_AVATAR_INDEX });
            expect(service.getTakenAvatars()).toEqual([VALID_AVATAR_INDEX_1, VALID_AVATAR_INDEX_2, VALID_AVATAR_INDEX_3]);
        });

        it('should result in an empty list when the last avatar is released', () => {
            service['takenAvatarsPayloadSubject'].next({ takenAvatars: [VALID_AVATAR_INDEX_7] });
            service['avatarReleasedSubject'].next({ avatarIndex: VALID_AVATAR_INDEX_7 });
            expect(service.getTakenAvatars()).toEqual([]);
        });
    });

    describe('Snapshot accessor (getTakenAvatars)', () => {
        it('should return an empty array before any connection', () => {
            expect(service.getTakenAvatars()).toEqual([]);
        });

        it('should return the current snapshot of takenAvatars$', () => {
            service.connect('game-1');
            service['takenAvatarsPayloadSubject'].next({ takenAvatars: [VALID_AVATAR_INDEX_1, VALID_AVATAR_INDEX_2] });
            expect(service.getTakenAvatars()).toEqual([VALID_AVATAR_INDEX_1, VALID_AVATAR_INDEX_2]);
        });
    });

    describe('Outgoing AvatarTaken emission (takeAvatar)', () => {
        it('should emit AvatarTaken with the gameId and avatarIndex after connect', () => {
            service.connect('game-1');
            service.takeAvatar(VALID_AVATAR_INDEX_1);
            expect(socketServiceSpy.emit).toHaveBeenCalledWith(SocketEvents.AvatarTaken, {
                gameId: 'game-1',
                avatarIndex: VALID_AVATAR_INDEX_1,
            });
        });

        it('should be a no-op before connect (gameId is null)', () => {
            service.takeAvatar(VALID_AVATAR_INDEX_1);
            expect(socketServiceSpy.emit).not.toHaveBeenCalled();
        });

        it('should be a no-op after disconnect (gameId reset to null)', () => {
            service.connect('game-1');
            service.disconnect();
            socketServiceSpy.emit.calls.reset();
            service.takeAvatar(VALID_AVATAR_INDEX_1);
            expect(socketServiceSpy.emit).not.toHaveBeenCalled();
        });
    });

    describe('Outgoing AvatarReleased emission (releaseAvatar)', () => {
        it('should emit AvatarReleased with the gameId and avatarIndex after connect', () => {
            service.connect('game-1');
            service.releaseAvatar(VALID_AVATAR_INDEX_1);
            expect(socketServiceSpy.emit).toHaveBeenCalledWith(SocketEvents.AvatarReleased, {
                gameId: 'game-1',
                avatarIndex: VALID_AVATAR_INDEX_1,
            });
        });

        it('should be a no-op before connect (gameId is null)', () => {
            service.releaseAvatar(VALID_AVATAR_INDEX_1);
            expect(socketServiceSpy.emit).not.toHaveBeenCalled();
        });

        it('should be a no-op after disconnect (gameId reset to null)', () => {
            service.connect('game-1');
            service.disconnect();
            socketServiceSpy.emit.calls.reset();
            service.releaseAvatar(VALID_AVATAR_INDEX_1);
            expect(socketServiceSpy.emit).not.toHaveBeenCalled();
        });
    });

    describe('Membership query (isAvatarTaken)', () => {
        beforeEach(() => service.connect('game-1'));

        it('should return true when the avatar is in the taken list', () => {
            service['takenAvatarsPayloadSubject'].next({ takenAvatars: [VALID_AVATAR_INDEX_1] });
            expect(service.isAvatarTaken(VALID_AVATAR_INDEX_1)).toBeTrue();
        });

        it('should return false when the avatar is not in the taken list', () => {
            service['takenAvatarsPayloadSubject'].next({ takenAvatars: [VALID_AVATAR_INDEX_1] });
            expect(service.isAvatarTaken(OUT_OF_BOUNDS_AVATAR_INDEX)).toBeFalse();
        });

        it('should return false when the taken list is empty', () => {
            expect(service.isAvatarTaken(VALID_AVATAR_INDEX_1)).toBeFalse();
        });
    });

    describe('Teardown and reset (disconnect)', () => {
        beforeEach(() => service.connect('game-1'));

        it('should reset takenAvatars$ to an empty array', () => {
            service['takenAvatarsPayloadSubject'].next({ takenAvatars: [VALID_AVATAR_INDEX_1, VALID_AVATAR_INDEX_2, VALID_AVATAR_INDEX_3] });
            service.disconnect();
            expect(service.getTakenAvatars()).toEqual([]);
        });

        it('should unsubscribe TakenAvatars socket event', () => {
            service.disconnect();
            expect(socketServiceSpy.unSubscribe).toHaveBeenCalledWith(SocketEvents.TakenAvatars);
        });

        it('should unsubscribe AvatarTaken socket event', () => {
            service.disconnect();
            expect(socketServiceSpy.unSubscribe).toHaveBeenCalledWith(SocketEvents.AvatarTaken);
        });

        it('should unsubscribe AvatarReleased socket event', () => {
            service.disconnect();
            expect(socketServiceSpy.unSubscribe).toHaveBeenCalledWith(SocketEvents.AvatarReleased);
        });

        it('should stop internal subscription handlers from firing after disconnect', () => {
            service['takenAvatarsPayloadSubject'].next({ takenAvatars: [VALID_AVATAR_INDEX_1] });
            service.disconnect();
            service['takenAvatarsPayloadSubject'].next({ takenAvatars: [VALID_AVATAR_INDEX_1, VALID_AVATAR_INDEX_2, VALID_AVATAR_INDEX_3] });
            expect(service.getTakenAvatars()).toEqual([]);
        });

        it('should be safe to call multiple times without throwing', () => {
            expect(() => {
                service.disconnect();
                service.disconnect();
            }).not.toThrow();
        });

        it('should not emit JoinGameLobbyRoom on isConnected$ after disconnect', () => {
            service.connect('game-1');
            service.disconnect();
            socketServiceSpy.emit.calls.reset();
            isConnected$.next(true);
            expect(socketServiceSpy.emit).not.toHaveBeenCalled();
        });
    });
});
