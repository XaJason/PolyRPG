import { Injectable } from '@angular/core';
import { GameInfo } from '@common/interface/game.interface';
import { BehaviorSubject, Observable } from 'rxjs';

@Injectable({
    providedIn: 'root',
})
export class LobbyService {
    private currentLobby: GameInfo | null = null;
    private lobbySubject: BehaviorSubject<GameInfo | null> = new BehaviorSubject<GameInfo | null>(this.currentLobby);
    readonly currentLobby$: Observable<GameInfo | null> = this.lobbySubject.asObservable();

    initialize(lobby: GameInfo): void {
        this.setLobbyState(lobby);
    }

    updateLobby(lobby: GameInfo): void {
        this.setLobbyState(lobby);
    }

    clearLobby(): void {
        this.setLobbyState(null);
    }

    isInLobby(): boolean {
        return this.currentLobby !== null;
    }

    getCurrentLobby(): GameInfo | null {
        return this.currentLobby;
    }

    getCurrentGameId(): string | null {
        return this.currentLobby?.id ?? null;
    }

    private setLobbyState(lobby: GameInfo | null): void {
        this.currentLobby = lobby;
        this.lobbySubject.next(this.currentLobby);
    }
}
