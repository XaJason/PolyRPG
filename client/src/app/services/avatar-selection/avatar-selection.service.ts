/** AI Usage Declaration: Real-time avatar selection */
import { Injectable, OnDestroy, inject } from '@angular/core';
import { SocketService } from '@app/services/socket/socket.service';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { AvatarPayload, AvatarUpdatePayload, TakenAvatarsPayload } from '@common/interface/socket-emit-payloads.interface';
import { BehaviorSubject, Observable, Subject, Subscription } from 'rxjs';

@Injectable({
    providedIn: 'root',
})
export class AvatarSelectionService implements OnDestroy {
    private readonly socketService = inject(SocketService);
    private subscriptions = new Subscription();

    private readonly takenAvatarsSubject = new BehaviorSubject<number[]>([]);
    private readonly takenAvatarsPayloadSubject = new Subject<TakenAvatarsPayload>();
    private readonly avatarTakenSubject = new Subject<AvatarPayload>();
    private readonly avatarReleasedSubject = new Subject<AvatarPayload>();
    private gameId: string | null = null;

    public readonly takenAvatars$: Observable<number[]> = this.takenAvatarsSubject.asObservable();

    public connect(gameId: string, playerId: string): void {
        this.disconnect();
        this.subscriptions = new Subscription();
        this.gameId = gameId;

        this.subscriptions.add(this.socketService.joinOnConnect(SocketEvents.JoinGameLobbyRoom, { gameId, playerId }));

        this.socketService.subscribe(SocketEvents.TakenAvatars, this.takenAvatarsPayloadSubject);
        this.subscriptions.add(
            this.takenAvatarsPayloadSubject.subscribe(({ takenAvatars }: TakenAvatarsPayload) => {
                this.takenAvatarsSubject.next([...takenAvatars]);
            }),
        );

        this.socketService.subscribe(SocketEvents.AvatarTaken, this.avatarTakenSubject);
        this.subscriptions.add(
            this.avatarTakenSubject.subscribe((data: AvatarPayload) => {
                const current = this.takenAvatarsSubject.getValue();
                if (!current.includes(data.avatarIndex)) {
                    this.takenAvatarsSubject.next([...current, data.avatarIndex]);
                }
            }),
        );

        this.socketService.subscribe(SocketEvents.AvatarReleased, this.avatarReleasedSubject);
        this.subscriptions.add(
            this.avatarReleasedSubject.subscribe((data: AvatarPayload) => {
                const current = this.takenAvatarsSubject.getValue();
                if (current.includes(data.avatarIndex)) {
                    this.takenAvatarsSubject.next(current.filter((index) => index !== data.avatarIndex));
                }
            }),
        );
    }

    public getTakenAvatars(): number[] {
        return this.takenAvatarsSubject.getValue();
    }

    public takeAvatar(avatarIndex: number): void {
        if (!this.gameId) return;

        this.socketService.emit<AvatarUpdatePayload>(SocketEvents.AvatarTaken, { gameId: this.gameId, avatarIndex });
    }

    public releaseAvatar(avatarIndex: number): void {
        if (!this.gameId) return;

        this.socketService.emit<AvatarUpdatePayload>(SocketEvents.AvatarReleased, { gameId: this.gameId, avatarIndex });
    }

    public isAvatarTaken(avatarIndex: number): boolean {
        return this.takenAvatarsSubject.getValue().includes(avatarIndex);
    }

    public disconnect(): void {
        this.subscriptions.unsubscribe();
        this.takenAvatarsSubject.next([]);
        this.gameId = null;
        this.socketService.unSubscribe(SocketEvents.TakenAvatars);
        this.socketService.unSubscribe(SocketEvents.AvatarTaken);
        this.socketService.unSubscribe(SocketEvents.AvatarReleased);
    }

    public ngOnDestroy(): void {
        this.disconnect();
        this.takenAvatarsSubject.complete();
        this.takenAvatarsPayloadSubject.complete();
        this.avatarTakenSubject.complete();
        this.avatarReleasedSubject.complete();
    }
}
