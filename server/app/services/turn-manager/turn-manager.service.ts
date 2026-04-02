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

    private remainingOnPause: number | null = null;
    private isPaused = false;

    phase$ = this.phaseSubject.asObservable();

    constructor(
        private readonly gameId: string,
        private readonly socketEmitService: SocketEmitService,
    ) {}

    pause(): void {
        this.isPaused = true;
        this.remainingOnPause = this.countdownSubject.value;
        this.stopTimer();
    }

    resume(): void {
        this.isPaused = false;
        if (this.remainingOnPause == null) return;
        this.runTurnCountdown(this.remainingOnPause);
        this.remainingOnPause = null;
    }

    startTurn(): void {
        this.stopTimer();
        this.isPaused = false;
        this.phaseSubject.next(TurnState.Starting);
        this.socketEmitService.emitCountdownInfo(this.gameId, { countdown: PRE_TURN_DELAY_SECONDS });
        this.runPreTurnCountdown(PRE_TURN_DELAY_SECONDS);
    }

    endTurn(): void {
        this.stopTimer();
        this.isPaused = false;
        this.phaseSubject.next(TurnState.Ended);
        this.countdownSubject.next(0);
    }

    destroy(): void {
        this.stopTimer();
        this.phaseSubject.complete();
        this.countdownSubject.complete();
    }

    private runPreTurnCountdown(remaining: number): void {
        this.timerSubscription = interval(ONE_SECOND_INTERVAL_MILLISECONDS)
            .pipe(take(remaining))
            .subscribe({
                next: () => {
                    remaining--;
                    this.countdownSubject.next(remaining);
                    this.socketEmitService.emitCountdownInfo(this.gameId, { countdown: remaining });
                },
                complete: () => {
                    this.startCountdown();
                },
            });
    }

    private startCountdown(): void {
        this.phaseSubject.next(TurnState.Active);
        this.runTurnCountdown(TURN_DURATION_SECONDS);
    }

    private runTurnCountdown(remaining: number): void {
        this.countdownSubject.next(remaining);
        this.socketEmitService.emitCountdownInfo(this.gameId, { countdown: remaining });

        this.timerSubscription = interval(ONE_SECOND_INTERVAL_MILLISECONDS)
            .pipe(
                take(remaining),
                map((i) => remaining - i - 1),
            )
            .subscribe({
                next: (time) => {
                    this.countdownSubject.next(time);
                    this.socketEmitService.emitCountdownInfo(this.gameId, { countdown: time });
                },
                complete: () => {
                    this.endTurn();
                },
            });
    }

    private stopTimer(): void {
        if (this.timerSubscription) {
            this.timerSubscription.unsubscribe();
            this.timerSubscription = undefined;
        }
    }
}
