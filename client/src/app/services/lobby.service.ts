import { Injectable } from '@angular/core';
import { GameInfo } from '@common/interface/game.interface';
import { BehaviorSubject, Observable } from 'rxjs';

@Injectable({
    providedIn: 'root',
})
export class LobbyService {
    private currentLobby: GameInfo | null = null;
<<<<<<< HEAD
<<<<<<< HEAD
    private lobbySubject = new BehaviorSubject<GameInfo | null>(this.currentLobby);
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
=======
    private lobbySubject: BehaviorSubject<GameInfo | null> = new BehaviorSubject<GameInfo | null>(this.currentLobby);
    readonly currentLobby$: Observable<GameInfo | null> = this.lobbySubject.asObservable();
=======
    private lobbySubject = new BehaviorSubject<GameInfo | null>(this.currentLobby);
    readonly lobby$: Observable<GameInfo | null> = this.lobbySubject.asObservable();
>>>>>>> 3f168d0 (refactor(frontend): unified naming and style of lobby.service)

    setLobby(lobby: GameInfo): void {
        this.setLobbyState(lobby);
    }

    updateLobby(lobby: GameInfo): void {
        this.setLobbyState(lobby);
    }

<<<<<<< HEAD
    clearLobby(): void {
<<<<<<< HEAD
        this.updateLobby(null);
>>>>>>> f24bce1 (feat(frontend): lobby service ts)
=======
=======
    reset(): void {
>>>>>>> 3f168d0 (refactor(frontend): unified naming and style of lobby.service)
        this.setLobbyState(null);
>>>>>>> 7eb48aa (feat(frontend): added lobby service update and current game ID)
    }

    isInLobby(): boolean {
        return this.currentLobby !== null;
    }

<<<<<<< HEAD
<<<<<<< HEAD
    getLobby(): GameInfo | null {
        return this.currentLobby;
    }

    getLobbyId(): string | null {
        return this.currentLobby?.id ?? null;
    }

    private setLobbyState(lobby: GameInfo | null): void {
=======
    getCurrentLobby(): GameInfo | null {
        return this.currentLobby;
    }

<<<<<<< HEAD
    private updateLobby(lobby: GameInfo | null): void {
>>>>>>> f24bce1 (feat(frontend): lobby service ts)
=======
    getCurrentGameId(): string | null {
=======
    getLobby(): GameInfo | null {
        return this.currentLobby;
    }

    getLobbyId(): string | null {
>>>>>>> 3f168d0 (refactor(frontend): unified naming and style of lobby.service)
        return this.currentLobby?.id ?? null;
    }

    private setLobbyState(lobby: GameInfo | null): void {
>>>>>>> 7eb48aa (feat(frontend): added lobby service update and current game ID)
        this.currentLobby = lobby;
        this.lobbySubject.next(this.currentLobby);
    }
}
