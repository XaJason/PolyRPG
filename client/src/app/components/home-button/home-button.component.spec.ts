/**
 * TESTING STRATEGY (SPRINT 2)
 * Verifies HomeButtonComponent in isolation: clicking the button delegates
 * to SessionLeaveService.leaveToHome with no arguments.
 * SessionLeaveService is replaced with a spy to prevent real navigation.
 *
 * AI USAGE DECLARATION:
 * - Header comments
 * - Tests
 */

import { TestBed } from '@angular/core/testing';
import { SessionLeaveService } from '@app/services/session-leave/session-leave.service';
import { HomeButtonComponent } from './home-button.component';

describe('HomeButtonComponent', () => {
    let component: HomeButtonComponent;
    let sessionLeaveServiceSpy: jasmine.SpyObj<SessionLeaveService>;

    beforeEach(() => {
        sessionLeaveServiceSpy = jasmine.createSpyObj('SessionLeaveService', ['leaveToHome']);

        TestBed.configureTestingModule({
            providers: [HomeButtonComponent, { provide: SessionLeaveService, useValue: sessionLeaveServiceSpy }],
        });

        component = TestBed.inject(HomeButtonComponent);
    });

    it('should be defined', () => {
        expect(component).toBeDefined();
    });

    describe('onClick', () => {
        it('calls leaveToHome exactly once', () => {
            component['onClick']();
            expect(sessionLeaveServiceSpy.leaveToHome).toHaveBeenCalledTimes(1);
        });

        it('calls leaveToHome with no arguments', () => {
            component['onClick']();
            expect(sessionLeaveServiceSpy.leaveToHome).toHaveBeenCalledWith();
        });
    });
});
