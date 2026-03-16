import { BehaviorSubject, interval, Subscription } from 'rxjs';
import { map, take } from 'rxjs/operators';
import { PRE_TURN_DELAY_SECONDS, TURN_DURATION_SECONDS, ONE_SECOND_INTERVAL_MILLISECONDS } from '@app/constants/turn-manager.constants';
import { TurnState } from '@common/enum/turn-state.enum';
import { Injectable } from '@nestjs/common';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';

@Injectable()
export class TurnManagerService {
    private timerSubscription: Subscription;
    private phaseSubject = new BehaviorSubject<TurnState>(TurnState.Idle);
    private countdownSubject = new BehaviorSubject<number>(0);

    public phase$ = this.phaseSubject.asObservable();
    public countdown$ = this.countdownSubject.asObservable();

    public constructor(
        private readonly gameId: string,
        private readonly socketEmitService: SocketEmitService,
    ) {}

    public startTurn(): void {
        this.stopTimer();
        this.phaseSubject.next(TurnState.Starting);
        this.socketEmitService.emitCountdownInfo(this.gameId, { countdown: PRE_TURN_DELAY_SECONDS });

        let remaining = PRE_TURN_DELAY_SECONDS;
        this.timerSubscription = interval(ONE_SECOND_INTERVAL_MILLISECONDS)
            .pipe(take(PRE_TURN_DELAY_SECONDS))
            .subscribe({
                next: () => {
                    remaining--;
                    this.countdownSubject.next(remaining);
                    this.socketEmitService.emitCountdownInfo(this.gameId, { countdown: remaining });
                },
                complete: () => this.startCountdown(),
            });
    }

    public endTurn(): void {
        this.stopTimer();
        this.phaseSubject.next(TurnState.Ended);
        this.countdownSubject.next(0);
    }

    public destroy(): void {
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
        this.countdownSubject.next(TURN_DURATION_SECONDS);

        this.timerSubscription = interval(ONE_SECOND_INTERVAL_MILLISECONDS)
            .pipe(
                take(TURN_DURATION_SECONDS),
                map((i) => TURN_DURATION_SECONDS - i - 1),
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
