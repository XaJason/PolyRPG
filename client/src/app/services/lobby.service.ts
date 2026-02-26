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
<<<<<<< HEAD
=======
        if (!this.hasActiveLobby()) {
            throw new Error('Cannot update lobby: not currently in a lobby.');
        }
>>>>>>> 0db9637 (refactor(frontend): modified method name for active lobby, fixed redundancy with currentLobby)
        this.setLobbyState(lobby);
    }

    reset(): void {
        this.setLobbyState(null);
    }

    hasActiveLobby(): boolean {
        return this.lobbySubject.getValue() !== null;
    }

    get lobby(): GameInfo | null {
        return this.lobbySubject.getValue();
    }

    getLobbyId(): string | null {
        return this.lobby?.id ?? null;
    }

    private setLobbyState(lobby: GameInfo | null): void {
        this.lobbySubject.next(lobby);
    }
}
