/**
 * TESTING STRATEGY (SPRINT 2)
 * Verifies RetryJoinModalComponent in isolation: the isVisible input signal
 * defaults to false and correctly reflects bound values; onRetryClicked emits
 * the retryJoin output exactly once with no payload; onGiveUpClicked delegates
 * to SessionLeaveService.leaveToHome with no arguments.
 * SessionLeaveService is replaced with a spy to prevent real navigation.
 *
 * AI USAGE DECLARATION:
 * - Header comments
 * - Tests
 */

import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SessionLeaveService } from '@app/services/session-leave/session-leave.service';
import { RetryJoinModalComponent } from './retry-join-modal.component';

describe('RetryJoinModalComponent', () => {
    let component: RetryJoinModalComponent;
    let fixture: ComponentFixture<RetryJoinModalComponent>;
    let sessionLeaveServiceSpy: jasmine.SpyObj<SessionLeaveService>;

    beforeEach(() => {
        sessionLeaveServiceSpy = jasmine.createSpyObj('SessionLeaveService', ['leaveToHome']);

        TestBed.configureTestingModule({
            imports: [RetryJoinModalComponent],
            providers: [{ provide: SessionLeaveService, useValue: sessionLeaveServiceSpy }],
        });

        fixture = TestBed.createComponent(RetryJoinModalComponent);
        component = fixture.componentInstance;
        fixture.detectChanges();
    });

    it('should be defined', () => {
        expect(component).toBeDefined();
    });

    // ── isVisible input ───────────────────────────────────────────────────
    describe('isVisible', () => {
        it('defaults to false', () => {
            expect(component.isVisible()).toBeFalse();
        });

        it('reflects true when the input is set to true', () => {
            fixture.componentRef.setInput('isVisible', true);
            expect(component.isVisible()).toBeTrue();
        });

        it('reflects false when the input is set back to false', () => {
            fixture.componentRef.setInput('isVisible', true);
            fixture.componentRef.setInput('isVisible', false);
            expect(component.isVisible()).toBeFalse();
        });
    });

    // ── onRetryClicked ────────────────────────────────────────────────────
    describe('onRetryClicked', () => {
        it('emits the retryJoin output exactly once', () => {
            spyOn(component.retryJoin, 'emit');
            component['onRetryClicked']();
            expect(component.retryJoin.emit).toHaveBeenCalledTimes(1);
        });

        it('emits retryJoin with no payload', () => {
            spyOn(component.retryJoin, 'emit');
            component['onRetryClicked']();
            expect(component.retryJoin.emit).toHaveBeenCalledWith();
        });
    });

    // ── onGiveUpClicked ───────────────────────────────────────────────────
    describe('onGiveUpClicked', () => {
        it('calls leaveToHome exactly once', () => {
            component['onGiveUpClicked']();
            expect(sessionLeaveServiceSpy.leaveToHome).toHaveBeenCalledTimes(1);
        });

        it('calls leaveToHome with no arguments', () => {
            component['onGiveUpClicked']();
            expect(sessionLeaveServiceSpy.leaveToHome).toHaveBeenCalledWith();
        });
    });
});
