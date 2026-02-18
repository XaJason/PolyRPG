import { Injectable } from '@angular/core';
import { Player } from '@common/interface/player.interface';
import { BehaviorSubject, Observable } from 'rxjs';

@Injectable({
    providedIn: 'root',
})
export class PlayerService {
    private player: Player | null = null;
    private playerSubject: BehaviorSubject<Player | null> = new BehaviorSubject<Player | null>(this.player);
    readonly player$: Observable<Player | null> = this.playerSubject.asObservable();

    setPlayer(player: Player): void {
        this.player = player;
        this.playerSubject.next(this.player);
    }

    getPlayer(): Player | null {
        return this.player;
    }

    reset(): void {
        this.player = null;
        this.playerSubject.next(this.player);
    }
}
