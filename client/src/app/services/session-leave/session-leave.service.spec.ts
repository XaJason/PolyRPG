/**
 * TESTING STRATEGY (SPRINT 2)
 * Verifies SessionLeaveService logic in isolation: leaving the waiting view,
 * receiving a locked-game notification, the double-leave guard, and the socket
 * reconnection reset.
 * All three injected services are replaced with Jasmine spies so no real
 * navigation, socket, or popup calls are made. fakeAsync/tick is used to flush
 * the zero-delay setTimeout that sequences popup display after navigation.
 *
 * EDGE CASES:
 * - leave() called twice: the second call must be silently ignored so cleanup
 *   and navigation do not fire more than once per session.
 * - leave(reason) sequencing: navigation must complete before the popup appears
 *   so the user is never shown an error on the wrong view.
 * - Socket reconnect resets the guard: a fresh connection must re-arm the guard
 *   so a subsequent leave on the new session is not silently dropped.
 *
 * AI USAGE DECLARATION:
 * - Header comments
 * - Tests
 */

import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import { PopupMessageService } from '@app/services/popup-message/popup-message.service';
import { SessionCleanupService } from '@app/services/session-cleanup/session-cleanup.service';
import { SocketService } from '@app/services/socket/socket.service';
import { Subject } from 'rxjs';
import { SessionLeaveService } from './session-leave.service';

describe('SessionLeaveService', () => {
    let service: SessionLeaveService;
    let socketServiceSpy: jasmine.SpyObj<SocketService>;
    let popupMessageServiceSpy: jasmine.SpyObj<PopupMessageService>;
    let sessionCleanupServiceSpy: jasmine.SpyObj<SessionCleanupService>;
    let isConnected$: Subject<boolean>;

    beforeEach(() => {
        isConnected$ = new Subject<boolean>();

        socketServiceSpy = jasmine.createSpyObj('SocketService', ['disconnect'], { isConnected$ });
        popupMessageServiceSpy = jasmine.createSpyObj('PopupMessageService', ['showPopup']);
        sessionCleanupServiceSpy = jasmine.createSpyObj('SessionCleanupService', ['cleanupAndGoHome', 'cleanupAndGoToJoinGame']);

        TestBed.configureTestingModule({
            providers: [
                SessionLeaveService,
                { provide: SocketService, useValue: socketServiceSpy },
                { provide: PopupMessageService, useValue: popupMessageServiceSpy },
                { provide: SessionCleanupService, useValue: sessionCleanupServiceSpy },
            ],
        });

        service = TestBed.inject(SessionLeaveService);
    });

    it('should create', () => {
        expect(service).toBeTruthy();
    });

    describe('leave() without reason', () => {
        it('should call cleanupAndGoToJoinGame', () => {
            service.leave();
            expect(sessionCleanupServiceSpy.cleanupAndGoToJoinGame).toHaveBeenCalledTimes(1);
        });

        it('should disconnect the socket before navigating', () => {
            const callOrder: string[] = [];
            socketServiceSpy.disconnect.and.callFake(() => callOrder.push('disconnect'));
            sessionCleanupServiceSpy.cleanupAndGoToJoinGame.and.callFake(() => callOrder.push('navigate'));

            service.leave();

            expect(callOrder).toEqual(['disconnect', 'navigate']);
        });

        it('should NOT call cleanupAndGoHome', () => {
            service.leave();
            expect(sessionCleanupServiceSpy.cleanupAndGoHome).not.toHaveBeenCalled();
        });

        it('should NOT show a popup when no reason is provided', fakeAsync(() => {
            service.leave();
            tick(0);
            expect(popupMessageServiceSpy.showPopup).not.toHaveBeenCalled();
        }));
    });

    describe('leave(reason)', () => {
        it('should call cleanupAndGoToJoinGame when a reason is provided', fakeAsync(() => {
            service.leave('La partie a été verrouillée');
            tick(0);
            expect(sessionCleanupServiceSpy.cleanupAndGoToJoinGame).toHaveBeenCalledTimes(1);
        }));

        it('should show the popup with the lock reason', fakeAsync(() => {
            service.leave('La partie a été verrouillée');
            tick(0);
            expect(popupMessageServiceSpy.showPopup).toHaveBeenCalledOnceWith('La partie a été verrouillée');
        }));

        it('should navigate before showing the popup', fakeAsync(() => {
            const callOrder: string[] = [];
            sessionCleanupServiceSpy.cleanupAndGoToJoinGame.and.callFake(() => callOrder.push('navigate'));
            popupMessageServiceSpy.showPopup.and.callFake(() => callOrder.push('popup'));

            service.leave('La partie a été verrouillée');
            tick(0);

            expect(callOrder).toEqual(['navigate', 'popup']);
        }));

        it('should NOT disconnect the socket when a reason is provided', fakeAsync(() => {
            service.leave('La partie a été verrouillée');
            tick(0);
            expect(socketServiceSpy.disconnect).not.toHaveBeenCalled();
        }));
    });

    describe('leaveToHome() without reason', () => {
        it('should call cleanupAndGoHome', () => {
            service.leaveToHome();
            expect(sessionCleanupServiceSpy.cleanupAndGoHome).toHaveBeenCalledTimes(1);
        });

        it('should disconnect the socket before navigating', () => {
            const callOrder: string[] = [];
            socketServiceSpy.disconnect.and.callFake(() => callOrder.push('disconnect'));
            sessionCleanupServiceSpy.cleanupAndGoHome.and.callFake(() => callOrder.push('navigate'));

            service.leaveToHome();

            expect(callOrder).toEqual(['disconnect', 'navigate']);
        });

        it('should NOT call cleanupAndGoToJoinGame', () => {
            service.leaveToHome();
            expect(sessionCleanupServiceSpy.cleanupAndGoToJoinGame).not.toHaveBeenCalled();
        });

        it('should NOT show a popup when no reason is provided', fakeAsync(() => {
            service.leaveToHome();
            tick(0);
            expect(popupMessageServiceSpy.showPopup).not.toHaveBeenCalled();
        }));
    });

    describe('leaveToHome(reason)', () => {
        it('should call cleanupAndGoHome when a reason is provided', fakeAsync(() => {
            service.leaveToHome('Hôte a quitté');
            tick(0);
            expect(sessionCleanupServiceSpy.cleanupAndGoHome).toHaveBeenCalledTimes(1);
        }));

        it('should show the popup with the provided reason', fakeAsync(() => {
            service.leaveToHome('Hôte a quitté');
            tick(0);
            expect(popupMessageServiceSpy.showPopup).toHaveBeenCalledOnceWith('Hôte a quitté');
        }));

        it('should navigate before showing the popup', fakeAsync(() => {
            const callOrder: string[] = [];
            sessionCleanupServiceSpy.cleanupAndGoHome.and.callFake(() => callOrder.push('navigate'));
            popupMessageServiceSpy.showPopup.and.callFake(() => callOrder.push('popup'));

            service.leaveToHome('Hôte a quitté');
            tick(0);

            expect(callOrder).toEqual(['navigate', 'popup']);
        }));

        it('should NOT disconnect the socket when a reason is provided', fakeAsync(() => {
            service.leaveToHome('Hôte a quitté');
            tick(0);
            expect(socketServiceSpy.disconnect).not.toHaveBeenCalled();
        }));
    });

    describe('Double-leave guard', () => {
        it('should ignore a second leave() call and not navigate twice', () => {
            service.leave();
            service.leave();
            expect(sessionCleanupServiceSpy.cleanupAndGoToJoinGame).toHaveBeenCalledTimes(1);
        });

        it('should ignore a second leaveToHome() call and not navigate twice', () => {
            service.leaveToHome();
            service.leaveToHome();
            expect(sessionCleanupServiceSpy.cleanupAndGoHome).toHaveBeenCalledTimes(1);
        });

        it('should ignore a mixed leave() then leaveToHome() double call', () => {
            service.leave();
            service.leaveToHome();
            expect(sessionCleanupServiceSpy.cleanupAndGoToJoinGame).toHaveBeenCalledTimes(1);
            expect(sessionCleanupServiceSpy.cleanupAndGoHome).not.toHaveBeenCalled();
        });

        it('should ignore a mixed leaveToHome() then leave() double call', () => {
            service.leaveToHome();
            service.leave();
            expect(sessionCleanupServiceSpy.cleanupAndGoHome).toHaveBeenCalledTimes(1);
            expect(sessionCleanupServiceSpy.cleanupAndGoToJoinGame).not.toHaveBeenCalled();
        });

        it('should not show the popup a second time when reason is provided and leave is called twice', fakeAsync(() => {
            service.leave('Partie verrouillée');
            service.leave('Partie verrouillée');
            tick(0);
            expect(popupMessageServiceSpy.showPopup).toHaveBeenCalledTimes(1);
        }));
    });

    describe('Socket reconnect resets hasHandledLeave', () => {
        it('should allow leave() again after socket reconnects', () => {
            service.leave();
            expect(sessionCleanupServiceSpy.cleanupAndGoToJoinGame).toHaveBeenCalledTimes(1);

            isConnected$.next(true);

            service.leave();
            expect(sessionCleanupServiceSpy.cleanupAndGoToJoinGame).toHaveBeenCalledTimes(2);
        });

        it('should NOT reset the guard on a false emission from isConnected$', () => {
            service.leave();
            isConnected$.next(false);
            service.leave();
            expect(sessionCleanupServiceSpy.cleanupAndGoToJoinGame).toHaveBeenCalledTimes(1);
        });

        it('should allow leaveToHome() again after socket reconnects', () => {
            service.leaveToHome();
            isConnected$.next(true);
            service.leaveToHome();
            expect(sessionCleanupServiceSpy.cleanupAndGoHome).toHaveBeenCalledTimes(2);
        });
    });
});
