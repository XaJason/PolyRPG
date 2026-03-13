import { TestBed } from '@angular/core/testing';
import { SessionLeaveService } from '@app/services/session-leave/session-leave.service';
import { PopupMessageService } from '@app/services/popup-message/popup-message.service';
import { SessionCleanupService } from '@app/services/session-cleanup/session-cleanup.service';
import { SocketService } from '@app/services/socket/socket.service';

describe('SessionLeaveService', () => {
    let service: SessionLeaveService;

    let socketServiceSpy: jasmine.SpyObj<Pick<SocketService, 'disconnect'>>;
    let popupMessageServiceSpy: jasmine.SpyObj<Pick<PopupMessageService, 'showPopup'>>;
    let sessionCleanupServiceSpy: jasmine.SpyObj<Pick<SessionCleanupService, 'cleanupAndGoToJoinGame' | 'cleanupAndGoHome'>>;

    beforeEach(() => {
        jasmine.clock().install();

        socketServiceSpy = jasmine.createSpyObj<Pick<SocketService, 'disconnect'>>('SocketService', ['disconnect']);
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
});
