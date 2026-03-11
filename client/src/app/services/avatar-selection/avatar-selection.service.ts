import { DestroyRef, Injectable, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SocketService } from '@app/services/socket/socket.service';
import { GAME_ID } from '@app/tokens';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { AvatarPayload } from '@common/interface/socket-emit-payloads.interface';
import { BehaviorSubject, Observable, Subject } from 'rxjs';

@Injectable({
    providedIn: 'root',
})
export class AvatarSelectionService {
    private readonly socketService = inject(SocketService);
    private readonly gameId = inject(GAME_ID);
    private readonly destroyRef = inject(DestroyRef);

    private readonly takenAvatarsSubject = new BehaviorSubject<number[]>([]);
    private readonly avatarTakenSubject = new Subject<AvatarPayload>();
    private readonly avatarReleasedSubject = new Subject<AvatarPayload>();

    public readonly takenAvatars$: Observable<number[]> = this.takenAvatarsSubject.asObservable();

    public constructor() {
        this.socketService.joinOnConnect(SocketEvents.JoinGameLobbyRoom, { gameId: this.gameId }, this.destroyRef);
        this.socketService.subscribe(SocketEvents.AvatarTaken, this.avatarTakenSubject);
        this.avatarTakenSubject.pipe(takeUntilDestroyed()).subscribe((data: AvatarPayload) => {
            const current = this.takenAvatarsSubject.getValue();
            if (!current.includes(data.avatarIndex)) {
                this.takenAvatarsSubject.next([...current, data.avatarIndex]);
            }
        });
        this.socketService.subscribe(SocketEvents.AvatarReleased, this.avatarReleasedSubject);
        this.avatarReleasedSubject.pipe(takeUntilDestroyed()).subscribe((data: AvatarPayload) => {
            const current = this.takenAvatarsSubject.getValue();
            if (current.includes(data.avatarIndex)) {
                this.takenAvatarsSubject.next(current.filter((index) => index !== data.avatarIndex));
            }
        });
        this.socketService.subscribe(SocketEvents.TakenAvatars, this.takenAvatarsSubject);
        this.destroyRef.onDestroy(() => {
            this.takenAvatarsSubject.complete();
            this.avatarTakenSubject.complete();
            this.avatarReleasedSubject.complete();
            this.socketService.unSubscribe(SocketEvents.TakenAvatars);
            this.socketService.unSubscribe(SocketEvents.AvatarTaken);
            this.socketService.unSubscribe(SocketEvents.AvatarReleased);
        });
    }

    public getTakenAvatars(): number[] {
        return this.takenAvatarsSubject.getValue();
    }

    public takeAvatar(avatarIndex: number): void {
        this.socketService.emit(SocketEvents.AvatarTaken, { gameId: this.gameId, avatarIndex });
    }

    public releaseAvatar(avatarIndex: number): void {
        this.socketService.emit(SocketEvents.AvatarReleased, { gameId: this.gameId, avatarIndex });
    }

    public isAvatarTaken(avatarIndex: number): boolean {
        return this.takenAvatarsSubject.getValue().includes(avatarIndex);
    }
}
