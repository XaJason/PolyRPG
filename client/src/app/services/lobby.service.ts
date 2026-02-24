import { Injectable } from '@angular/core';
import { GameInfo } from '@common/interface/game.interface';
import { BehaviorSubject, Observable } from 'rxjs';

@Injectable({
    providedIn: 'root',
})
export class LobbyService {
    private currentLobby: GameInfo | null = null;
    private lobbySubject = new BehaviorSubject<GameInfo | null>(this.currentLobby);
    readonly lobby$: Observable<GameInfo | null> = this.lobbySubject.asObservable();

    setLobby(lobby: GameInfo): void {
        this.setLobbyState(lobby);
    }

    updateLobby(lobby: GameInfo): void {
        this.setLobbyState(lobby);
    }

    reset(): void {
        this.setLobbyState(null);
    }

    isInLobby(): boolean {
        return this.currentLobby !== null;
    }

    getLobby(): GameInfo | null {
        return this.currentLobby;
    }

    getLobbyId(): string | null {
        return this.currentLobby?.id ?? null;
    }

    private setLobbyState(lobby: GameInfo | null): void {
        this.currentLobby = lobby;
        this.lobbySubject.next(this.currentLobby);
    }
}
