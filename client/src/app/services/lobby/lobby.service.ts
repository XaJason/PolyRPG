import { Injectable } from '@angular/core';
import { GameInfo } from '@common/interface/game.interface';
import { BehaviorSubject, Observable } from 'rxjs';

@Injectable({
    providedIn: 'root',
})
export class LobbyService {
    private readonly lobbySubject = new BehaviorSubject<GameInfo | null>(null);
    readonly lobby$: Observable<GameInfo | null> = this.lobbySubject.asObservable();

    /**
     * Sets the current lobby state, typically when the user initially joins or
     * when a lobby is explicitly loaded for the first time.
     */
    setLobby(lobby: GameInfo): void {
        this.setLobbyState(lobby);
    }

    /**
     * Updates the lobby state for an existing lobby (e.g., server push).
     * Throws if there is no active lobby to prevent inconsistent state.
     */
    updateLobby(lobby: GameInfo): void {
        if (!this.hasActiveLobby()) {
            throw new Error('Impossible de mettre a jour le lobby : aucun lobby actif.');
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
        return this.lobby?.id ?? null;
    }

    get lobby(): GameInfo | null {
        return this.lobbySubject.getValue();
    }

    private setLobbyState(lobby: GameInfo | null): void {
        this.lobbySubject.next(lobby);
    }
}
