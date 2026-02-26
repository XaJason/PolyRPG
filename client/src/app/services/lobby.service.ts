import { Injectable } from '@angular/core';
import { GameInfo } from '@common/interface/game.interface';
import { BehaviorSubject, Observable } from 'rxjs';

@Injectable({
    providedIn: 'root',
})
export class LobbyService {
    private lobbySubject = new BehaviorSubject<GameInfo | null>(null);
    readonly lobby$: Observable<GameInfo | null> = this.lobbySubject.asObservable();

    /**
     * Sets the lobby state when initially joining a lobby.
     * Use this when the user first joins a lobby.
     * @param lobby The lobby information to set as current.
     */
    setLobby(lobby: GameInfo): void {
        this.setLobbyState(lobby);
    }

    /**
     * Updates the lobby state from a server push or external update.
     * Throws if not currently in a lobby.
     * @param lobby The updated lobby information.
     * @throws Error if not currently in a lobby.
     */
    updateLobby(lobby: GameInfo): void {
        if (!this.isInLobby()) {
            throw new Error('Cannot update lobby: not currently in a lobby.');
        }
        this.setLobbyState(lobby);
    }

    reset(): void {
        this.setLobbyState(null);
    }

    isInLobby(): boolean {
        return this.lobbySubject.getValue() !== null;
    }

    getLobby(): GameInfo | null {
        return this.lobbySubject.getValue();
    }

    getLobbyId(): string | null {
        return this.lobbySubject.getValue()?.id ?? null;
    }

    private setLobbyState(lobby: GameInfo | null): void {
        this.lobbySubject.next(lobby);
    }
}
