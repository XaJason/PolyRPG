import { Injectable, InjectionToken, OnDestroy, inject, Inject } from '@angular/core';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { BehaviorSubject, Observable, Subject } from 'rxjs';
import { SocketService } from './socket.service';
import { AvatarPayload } from '@common/interface/socket-emit-payloads.interface';

export const GAME_ID = new InjectionToken<string>('gameId');

@Injectable({
    providedIn: 'root',
})
export class AvatarSelectionService implements OnDestroy {
    private socketService = inject(SocketService);

    private takenAvatarsSubject = new BehaviorSubject<number[]>([]);
    private avatarTakenSubject = new Subject<AvatarPayload>();
    private avatarReleasedSubject = new Subject<AvatarPayload>();

    readonly takenAvatars$: Observable<number[]> = this.takenAvatarsSubject.asObservable();

    constructor(@Inject(GAME_ID) gameId: string) {
        this.socketService.joinOnConnect(SocketEvents.JoinGameLobbyRoom, { gameId });
        this.socketService.subscribe(SocketEvents.AvatarTaken, this.avatarTakenSubject);
        this.avatarTakenSubject.subscribe((data: AvatarPayload) => {
            const current = this.takenAvatarsSubject.getValue();
            if (!current.includes(data.avatarIndex)) {
                this.takenAvatarsSubject.next([...current, data.avatarIndex]);
            }
        });
        this.socketService.subscribe(SocketEvents.AvatarReleased, this.avatarReleasedSubject);
        this.avatarReleasedSubject.subscribe((data: AvatarPayload) => {
            const current = this.takenAvatarsSubject.getValue();
            if (current.includes(data.avatarIndex)) {
                this.takenAvatarsSubject.next(current.filter((index) => index !== data.avatarIndex));
            }
        });
        this.socketService.subscribe(SocketEvents.TakenAvatars, this.takenAvatarsSubject);
    }

    getTakenAvatars(): number[] {
        return this.takenAvatarsSubject.getValue();
    }

    takeAvatar(avatarIndex: number): void {
        this.socketService.emit(SocketEvents.AvatarTaken, { gameId: GAME_ID, avatarIndex });
    }

    releaseAvatar(avatarIndex: number): void {
        this.socketService.emit(SocketEvents.AvatarReleased, { gameId: GAME_ID, avatarIndex });
    }

    isAvatarTaken(avatarIndex: number): boolean {
        return this.takenAvatarsSubject.getValue().includes(avatarIndex);
    }

    ngOnDestroy(): void {
        this.takenAvatarsSubject.complete();
        this.avatarTakenSubject.complete();
        this.avatarReleasedSubject.complete();
        this.socketService.unSubscribe(SocketEvents.TakenAvatars);
        this.socketService.unSubscribe(SocketEvents.AvatarTaken);
        this.socketService.unSubscribe(SocketEvents.AvatarReleased);
        this.socketService.unSubscribe(SocketEvents.GameStateChanged);
    }
}
