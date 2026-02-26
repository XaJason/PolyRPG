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
