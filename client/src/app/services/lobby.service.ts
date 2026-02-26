import { Injectable } from '@angular/core';
import { GameInfo } from '@common/interface/game.interface';
import { BehaviorSubject, Observable } from 'rxjs';

@Injectable({
    providedIn: 'root',
})
export class LobbyService {
    private lobbySubject = new BehaviorSubject<GameInfo | null>(null);
    readonly lobby$: Observable<GameInfo | null> = this.lobbySubject.asObservable();

    setLobby(lobby: GameInfo): void {
        this.setLobbyState(lobby);
    }

    updateLobby(lobby: GameInfo): void {
        if (!this.hasActiveLobby()) {
            throw new Error('Cannot update lobby: not currently in a lobby.');
        }
        this.setLobbyState(lobby);
    }

    reset(): void {
        this.setLobbyState(null);
    }

    hasActiveLobby(): boolean {
        return this.lobbySubject.getValue() !== null;
    }

    getLobbyId(): string | null {
        return this.getLobby()?.id ?? null;
    }

    getLobby(): GameInfo | null {
        return this.lobbySubject.getValue();
    }

    private setLobbyState(lobby: GameInfo | null): void {
        this.lobbySubject.next(lobby);
    }
}
