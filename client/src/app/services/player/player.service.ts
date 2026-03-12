import { Injectable } from '@angular/core';
import { Player } from '@common/interface/player.interface';
import { BehaviorSubject, Observable } from 'rxjs';

@Injectable({
    providedIn: 'root',
})
export class PlayerService {
    private readonly playerSubject = new BehaviorSubject<Player | null>(null);
    public readonly player$: Observable<Player | null> = this.playerSubject.asObservable();

    public setPlayer(player: Player): void {
        this.playerSubject.next(player);
    }

    public getPlayer(): Player | null {
        return this.playerSubject.getValue();
    }

    public isHost(): boolean {
        return this.getPlayer()?.isHost ?? false;
    }

    public reset(): void {
        this.playerSubject.next(null);
    }
}
