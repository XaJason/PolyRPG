import { Injectable } from '@angular/core';
import { Player } from '@common/interface/player.interface';
import { BehaviorSubject } from 'rxjs';

@Injectable({
    providedIn: 'root',
})
export class PlayerService {
    private readonly playerSubject = new BehaviorSubject<Player | null>(null);

    setPlayer(player: Player): void {
        this.playerSubject.next(player);
    }

    getPlayer(): Player | null {
        return this.playerSubject.getValue();
    }

    isHost(): boolean {
        return this.getPlayer()?.isHost ?? false;
    }

    reset(): void {
        this.playerSubject.next(null);
    }
}
