import { BehaviorSubject, interval, Subscription } from 'rxjs';
import { map, take } from 'rxjs/operators';
import { PRE_TURN_DELAY, TURN_DURATION, SECOND_INTERVAL } from '@common/constants';
import { TurnState } from '@common/enum/turn-state.enum';
import { Injectable } from '@nestjs/common';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';

@Injectable()
export class TurnManagerService {
    private timerSubscription: Subscription;
    private phaseSubject = new BehaviorSubject<TurnState>(TurnState.Idle);
    private countdownSubject = new BehaviorSubject<number>(0);

    phase$ = this.phaseSubject.asObservable();
    countdown$ = this.countdownSubject.asObservable();

    constructor(
        private readonly gameId: string,
        private readonly socketEmitService: SocketEmitService,
    ) {}

    startTurn(): void {
        this.stopTimer();
        this.phaseSubject.next(TurnState.Starting);
        this.socketEmitService.emitCountdownInfo(this.gameId, { countdown: PRE_TURN_DELAY });

        let remaining = PRE_TURN_DELAY;
        this.timerSubscription = interval(SECOND_INTERVAL)
            .pipe(take(PRE_TURN_DELAY))
            .subscribe({
                next: () => {
                    remaining--;
                    this.countdownSubject.next(remaining);
                    this.socketEmitService.emitCountdownInfo(this.gameId, { countdown: remaining });
                },
                complete: () => this.startCountdown(),
            });
    }

    endTurn(): void {
        this.stopTimer();
        this.phaseSubject.next(TurnState.Ended);
        this.countdownSubject.next(0);
    }

    destroy(): void {
        this.stopTimer();
        this.phaseSubject.complete();
        this.countdownSubject.complete();
    }

    private stopTimer(): void {
        if (this.timerSubscription) {
            this.timerSubscription.unsubscribe();
            this.timerSubscription = undefined;
        }
    }

    private startCountdown(): void {
        this.phaseSubject.next(TurnState.Active);
        this.countdownSubject.next(TURN_DURATION);

        this.timerSubscription = interval(SECOND_INTERVAL)
            .pipe(
                take(TURN_DURATION),
                map((i) => TURN_DURATION - i - 1),
            )
            .subscribe({
                next: (time) => {
                    this.countdownSubject.next(time);
                    this.socketEmitService.emitCountdownInfo(this.gameId, { countdown: time });
                },
                complete: () => this.endTurn(),
            });
    }
}
