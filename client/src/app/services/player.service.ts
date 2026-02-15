import { Injectable } from '@angular/core';
import { PlayerInfo } from '@common/interface/player.interface';
import { BehaviorSubject, Observable } from 'rxjs';

@Injectable({
    providedIn: 'root',
})
export class PlayerService {
    private playerInfo: PlayerInfo | null = null;
    private playerInfoSubject: BehaviorSubject<PlayerInfo | null> = new BehaviorSubject<PlayerInfo | null>(this.playerInfo);
    readonly playerInfo$: Observable<PlayerInfo | null> = this.playerInfoSubject.asObservable();

    setPlayerInfo(info: PlayerInfo): void {
        this.playerInfo = info;
        this.playerInfoSubject.next(this.playerInfo);
    }

    getPlayerInfo(): PlayerInfo | null {
        return this.playerInfo;
    }

    reset(): void {
        this.playerInfo = null;
        this.playerInfoSubject.next(this.playerInfo);
    }
}
