import { PRE_TURN_DELAY_SECONDS } from '@app/constants/turn-manager.constants';
import { TurnState } from '@app/enum/turn-state.enum';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { MILLISECONDS_PER_SECOND, TURN_DURATION_SECONDS } from '@common/common.constants';
import { Injectable } from '@nestjs/common';
import { BehaviorSubject, interval, Subscription } from 'rxjs';
import { map, take } from 'rxjs/operators';

@Injectable()
export class TurnTimeService {
    private timerSubscription: Subscription | undefined;
    private phaseSubject = new BehaviorSubject<TurnState>(TurnState.Idle);
    private countdownSubject = new BehaviorSubject<number>(0);

    private gameId: string | null = null;
    private remainingOnPause: number | null = null;

    phase$ = this.phaseSubject.asObservable();

    constructor(private readonly socketEmitService: SocketEmitService) {}

    initialize(gameId: string): void {
        this.gameId = gameId;
    }

    pause(): void {
        this.remainingOnPause = this.countdownSubject.value;
        this.stopTimer();
    }

    resume(): void {
        if (this.remainingOnPause == null) return;
        this.runTurnCountdown(this.remainingOnPause);
        this.remainingOnPause = null;
    }

    startTurn(): void {
        const gameId = this.requireGameId();
        this.stopTimer();
        this.phaseSubject.next(TurnState.Starting);
        this.socketEmitService.emitCountdownInfo(gameId, { countdown: PRE_TURN_DELAY_SECONDS });
        this.runPreTurnCountdown(PRE_TURN_DELAY_SECONDS);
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

    private runPreTurnCountdown(remaining: number): void {
        const gameId = this.requireGameId();
        this.timerSubscription = interval(MILLISECONDS_PER_SECOND)
            .pipe(take(remaining))
            .subscribe({
                next: () => {
                    remaining--;
                    this.countdownSubject.next(remaining);
                    this.socketEmitService.emitCountdownInfo(gameId, { countdown: remaining });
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
        const gameId = this.requireGameId();
        this.countdownSubject.next(remaining);
        this.socketEmitService.emitCountdownInfo(gameId, { countdown: remaining });

        this.timerSubscription = interval(MILLISECONDS_PER_SECOND)
            .pipe(
                take(remaining),
                map((i) => remaining - i - 1),
            )
            .subscribe({
                next: (time) => {
                    this.countdownSubject.next(time);
                    this.socketEmitService.emitCountdownInfo(gameId, { countdown: time });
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

    private requireGameId(): string {
        if (this.gameId === null) {
            throw new Error('TurnTimeService must be initialized before use.');
        }

        return this.gameId;
    }
}
