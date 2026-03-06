// import { Injectable, DestroyRef, inject } from '@angular/core';
// import { BehaviorSubject, Subject, interval, timer, Subscription } from 'rxjs';
// import { map, take } from 'rxjs/operators';

// type TurnPhase = 'waiting' | 'starting' | 'playing';

// @Injectable({
//     providedIn: 'root',
// })
// export class TurnTimerService {
//     private destroyRef = inject(DestroyRef);

//     private readonly PRE_TURN_DELAY = 3;
//     private readonly TURN_DURATION = 30;

//     private timerSub?: Subscription;

//     private phaseSubject = new BehaviorSubject<TurnPhase>('waiting');
//     phase$ = this.phaseSubject.asObservable();

//     private countdownSubject = new BehaviorSubject<number>(0);
//     countdown$ = this.countdownSubject.asObservable();

//     private preTurnSubject = new Subject<number>();
//     preTurn$ = this.preTurnSubject.asObservable();

//     private turnEndedSubject = new Subject<void>();
//     turnEnded$ = this.turnEndedSubject.asObservable();

//     constructor() {}

//     startTurn(): void {
//         this.stopTimer();

//         this.phaseSubject.next('starting');

//         let remaining = this.PRE_TURN_DELAY;

//         this.preTurnSubject.next(remaining);

//         const preTurnTimer = interval(1000).pipe(take(this.PRE_TURN_DELAY));

//         this.timerSub = preTurnTimer.subscribe({
//             next: () => {
//                 remaining--;
//                 if (remaining > 0) {
//                     this.preTurnSubject.next(remaining);
//                 }
//             },
//             complete: () => {
//                 this.startCountdown();
//             },
//         });
//     }

//     private startCountdown(): void {
//         this.phaseSubject.next('playing');

//         this.countdownSubject.next(this.TURN_DURATION);

//         this.timerSub = interval(1000)
//             .pipe(
//                 take(this.TURN_DURATION),
//                 map((i) => this.TURN_DURATION - i - 1),
//             )
//             .subscribe({
//                 next: (time) => {
//                     this.countdownSubject.next(time);
//                 },
//                 complete: () => {
//                     this.endTurn();
//                 },
//             });
//     }

//     endTurn(): void {
//         this.stopTimer();

//         this.phaseSubject.next('waiting');

//         this.countdownSubject.next(0);

//         this.turnEndedSubject.next();
//     }

//     private stopTimer(): void {
//         if (this.timerSub) {
//             this.timerSub.unsubscribe();
//             this.timerSub = undefined;
//         }
//     }
// }
