import { Injectable } from '@angular/core';
import { GameInfo } from '@common/interface/game.interface';
import { BehaviorSubject } from 'rxjs';

@Injectable({
    providedIn: 'root',
})
export class LobbyService {
    private readonly lobbySubject = new BehaviorSubject<GameInfo | null>(null);
    public readonly lobby$ = this.lobbySubject.asObservable();

    /**
     * Sets the current lobby state, typically when the user initially joins or
     * when a lobby is explicitly loaded for the first time.
     */
    public setLobby(lobby: GameInfo): void {
        this.setLobbyState(lobby);
    }

    /**
     * Updates the lobby state for an existing lobby (e.g., server push).
     * Throws if there is no active lobby to prevent inconsistent state.
     */
    public updateLobby(lobby: GameInfo): void {
        if (!this.hasActiveLobby()) {
            throw new Error('Impossible de mettre a jour le lobby : aucun lobby actif.');
        }
        this.setLobbyState(lobby);
    }

    public reset(): void {
        this.setLobbyState(null);
    }

    public hasActiveLobby(): boolean {
        return this.lobbySubject.getValue() !== null;
    }

    public getLobbyId(): string | null {
        return this.lobby?.id ?? null;
    }

    public getHostId(): string | null {
        const lobby = this.lobby;
        if (!lobby) {
            return null;
        }

        const hostPlayer = lobby.players.find((player) => player.isHost);
        return hostPlayer?.id ?? null;
    }

    public get lobby(): GameInfo | null {
        return this.lobbySubject.getValue();
    }

    private setLobbyState(lobby: GameInfo | null): void {
        this.lobbySubject.next(lobby);
    }
}
