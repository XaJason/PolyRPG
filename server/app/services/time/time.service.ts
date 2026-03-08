import { BehaviorSubject, interval, Subscription } from 'rxjs';
import { map, take } from 'rxjs/operators';
import { PRE_TURN_DELAY, TURN_DURATION, SECOND_INTERVAL } from '@common/constants';
import { TurnState } from '@common/enum/turn-state.enum';
import { Injectable } from '@nestjs/common';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';

@Injectable()
export class TimeService {
    private timerSub: Subscription;
    private phaseSubject = new BehaviorSubject<TurnState>(TurnState.Idle);
    phase$ = this.phaseSubject.asObservable();
    private countdownSubject = new BehaviorSubject<number>(0);
    countdown$ = this.countdownSubject.asObservable();

    constructor(
        private readonly gameId: string,
        private readonly socketEmitService: SocketEmitService,
    ) {}

    startTurn(): void {
        this.stopTimer();
        this.phaseSubject.next(TurnState.Starting);
        this.socketEmitService.emitTurnCountdown(this.gameId, { countdown: PRE_TURN_DELAY });

        let remaining = PRE_TURN_DELAY;
        this.timerSub = interval(SECOND_INTERVAL)
            .pipe(take(PRE_TURN_DELAY))
            .subscribe({
                next: () => {
                    remaining--;
                    this.countdownSubject.next(remaining);
                    this.socketEmitService.emitTurnCountdown(this.gameId, { countdown: remaining });
                },
                complete: () => this.startCountdown(),
            });
    }

    private startCountdown(): void {
        this.phaseSubject.next(TurnState.Active);
        this.countdownSubject.next(TURN_DURATION);
        this.socketEmitService.emitTurnStarted(this.gameId, { countdown: TURN_DURATION });

        this.timerSub = interval(SECOND_INTERVAL)
            .pipe(
                take(TURN_DURATION),
                map((i) => TURN_DURATION - i - 1),
            )
            .subscribe({
                next: (time) => {
                    this.countdownSubject.next(time);
                    this.socketEmitService.emitTurnCountdown(this.gameId, { countdown: time });
                },
                complete: () => this.endTurn(),
            });
    }

    endTurn(): void {
        this.stopTimer();
        this.phaseSubject.next(TurnState.Ended);
        this.countdownSubject.next(0);
        this.socketEmitService.emitTurnEnded(this.gameId);
    }

    private stopTimer(): void {
        if (this.timerSub) {
            this.timerSub.unsubscribe();
            this.timerSub = undefined;
        }
    }

    destroy(): void {
        this.stopTimer();
        this.phaseSubject.complete();
        this.countdownSubject.complete();
    }
}
