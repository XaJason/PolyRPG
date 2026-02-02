import { TestBed } from '@angular/core/testing';
import { SocketService } from './socket.service';
import { GameEvents } from '@common/enum/game-events.enum';

describe('SocketService', () => {
    let service: SocketService;
    let mockSocket: any;

    beforeEach(() => {
        mockSocket = {
            on: jasmine.createSpy('on'),
            emit: jasmine.createSpy('emit'),
            off: jasmine.createSpy('off'),
        };

        spyOn(require('socket.io-client'), 'io').and.returnValue(mockSocket);

        TestBed.configureTestingModule({
            providers: [SocketService],
        });

        service = TestBed.inject(SocketService);
    });

    it('should be created', () => {
        expect(service).toBeTruthy();
    });

    it('should setup socket listeners on construction', () => {
        expect(mockSocket.on).toHaveBeenCalledWith(GameEvents.REQUEST_RELOAD, jasmine.any(Function));
        expect(mockSocket.on).toHaveBeenCalledWith('connect', jasmine.any(Function));
    });

    it('should emit reload event when REQUEST_RELOAD is received', (done) => {
        const reloadCallback = mockSocket.on.calls.argsFor(0)[1];

        service.onReloadRequested$.subscribe(() => {
            done();
        });

        reloadCallback();
    });

    it('should join admin room on connect', () => {
        const connectCallback = mockSocket.on.calls.argsFor(1)[1];

        connectCallback();

        expect(mockSocket.emit).toHaveBeenCalledWith(GameEvents.JOIN_ADMIN_ROOM);
    });
});