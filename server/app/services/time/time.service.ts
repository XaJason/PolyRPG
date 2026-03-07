import { Injectable } from '@nestjs/common';
import { BehaviorSubject, interval, Subscription } from 'rxjs';
import { map, take } from 'rxjs/operators';
import { PRE_TURN_DELAY, TURN_DURATION, SECOND_INTERVAL } from '@common/constants';
import { TurnState } from '@common/enum/turn-state.enum';

@Injectable()
export class TimeService {
    private timerSub: Subscription;

    private phaseSubject = new BehaviorSubject<TurnState>(TurnState.Idle);
    phase$ = this.phaseSubject.asObservable();

    private countdownSubject = new BehaviorSubject<number>(0);
    countdown$ = this.countdownSubject.asObservable();

    startTurn(): void {
        this.stopTimer();
        this.phaseSubject.next(TurnState.Starting);

        let remaining = PRE_TURN_DELAY;
        const preTurnTimer = interval(SECOND_INTERVAL).pipe(take(PRE_TURN_DELAY));

        this.timerSub = preTurnTimer.subscribe({
            next: () => {
                remaining--;
                this.countdownSubject.next(remaining);
            },
            complete: () => {
                this.startCountdown();
            },
        });
    }

    private startCountdown(): void {
        this.phaseSubject.next(TurnState.Active);
        this.countdownSubject.next(TURN_DURATION);
        this.timerSub = interval(SECOND_INTERVAL)
            .pipe(
                take(TURN_DURATION),
                map((i) => TURN_DURATION - i - 1),
            )
            .subscribe({
                next: (time) => {
                    this.countdownSubject.next(time);
                },
                complete: () => {
                    this.endTurn();
                },
            });
    }

    endTurn(): void {
        this.stopTimer();
        this.phaseSubject.next(TurnState.Starting);
        this.countdownSubject.next(0);
    }

    private stopTimer(): void {
        if (this.timerSub) {
            this.timerSub.unsubscribe();
            this.timerSub = undefined;
        }
    }
}
