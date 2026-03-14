import { TestBed } from '@angular/core/testing';
import { PopupMessageService } from '@app/services/popup-message/popup-message.service';
import { SessionCleanupService } from '@app/services/session-cleanup/session-cleanup.service';
import { SessionLeaveService } from '@app/services/session-leave/session-leave.service';
import { SocketService } from '@app/services/socket/socket.service';
import { EMPTY } from 'rxjs';

describe('SessionLeaveService', () => {
    let service: SessionLeaveService;

    let socketServiceSpy: jasmine.SpyObj<Pick<SocketService, 'disconnect' | 'isConnected$'>>;
    let popupMessageServiceSpy: jasmine.SpyObj<Pick<PopupMessageService, 'showPopup'>>;
    let sessionCleanupServiceSpy: jasmine.SpyObj<Pick<SessionCleanupService, 'cleanupAndGoToJoinGame' | 'cleanupAndGoHome'>>;

    beforeEach(() => {
        jasmine.clock().install();

        socketServiceSpy = jasmine.createSpyObj<Pick<SocketService, 'disconnect' | 'isConnected$'>>('SocketService', ['disconnect'], {
            isConnected$: EMPTY,
        });
        popupMessageServiceSpy = jasmine.createSpyObj<Pick<PopupMessageService, 'showPopup'>>('PopupMessageService', ['showPopup']);
        sessionCleanupServiceSpy = jasmine.createSpyObj<Pick<SessionCleanupService, 'cleanupAndGoToJoinGame' | 'cleanupAndGoHome'>>(
            'SessionCleanupService',
            ['cleanupAndGoToJoinGame', 'cleanupAndGoHome'],
        );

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

    afterEach(() => {
        jasmine.clock().uninstall();
    });

    it('should finalize leave and show popup when a reason is provided', () => {
        service.leave('Lobby closed');

        expect(popupMessageServiceSpy.showPopup).not.toHaveBeenCalled();
        expect(socketServiceSpy.disconnect).not.toHaveBeenCalled();
        expect(sessionCleanupServiceSpy.cleanupAndGoToJoinGame).toHaveBeenCalledTimes(1);

        jasmine.clock().tick(0);
        expect(popupMessageServiceSpy.showPopup).toHaveBeenCalledOnceWith('Lobby closed');
    });

    it('should disconnect socket and finalize leave when no reason is provided', () => {
        service.leave();

        expect(socketServiceSpy.disconnect).toHaveBeenCalledTimes(1);
        expect(sessionCleanupServiceSpy.cleanupAndGoToJoinGame).toHaveBeenCalledTimes(1);
    });

    it('should be idempotent once leave has been handled', () => {
        service.leave('Lobby closed');
        service.leave();

        expect(sessionCleanupServiceSpy.cleanupAndGoToJoinGame).toHaveBeenCalledTimes(1);

        jasmine.clock().tick(0);
        expect(popupMessageServiceSpy.showPopup).toHaveBeenCalledTimes(1);
    });

    it('should leave to home when requested', () => {
        service.leaveToHome();

        expect(socketServiceSpy.disconnect).toHaveBeenCalledTimes(1);
        expect(sessionCleanupServiceSpy.cleanupAndGoHome).toHaveBeenCalledTimes(1);
        expect(sessionCleanupServiceSpy.cleanupAndGoToJoinGame).not.toHaveBeenCalled();
    });

    it('should leave to home and show popup when a reason is provided', () => {
        service.leaveToHome('Kicked by host');

        expect(sessionCleanupServiceSpy.cleanupAndGoHome).toHaveBeenCalledTimes(1);
        expect(sessionCleanupServiceSpy.cleanupAndGoToJoinGame).not.toHaveBeenCalled();

        jasmine.clock().tick(0);
        expect(popupMessageServiceSpy.showPopup).toHaveBeenCalledOnceWith('Kicked by host');
    });
});
