const MILLISECONDS_PER_SECOND = 1000;
<<<<<<< HEAD
    private readonly currentTime = signal<number>(Date.now());

    constructor() {
        setInterval(() => {
            this.currentTime.set(Date.now());
        }, MILLISECONDS_PER_SECOND);
    }
    readonly gameDuration = computed(() => {
        const game = this.game();
        if (!game || !game.startedAtMs) return 0;

        const end = game.endedAtMs ?? this.currentTime();
        return Math.max(0, Math.floor((end - game.startedAtMs) / MILLISECONDS_PER_SECOND));
    });
    setEndedAtMs(endedAtMs: number): void {
        const currentGame = this.game();
        if (!currentGame) return;
        this.game.set({ ...currentGame, endedAtMs });
    }
const MILLISECONDS_PER_SECOND = 1000;
=======
>>>>>>> efc05c5e (fix: proper gameDuration calculation that does not need refresh)
import { Injectable, Signal, computed, signal } from '@angular/core';
import { findPlayerById } from '@app/utils/player-lookup.utils';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';

@Injectable({
    providedIn: 'root',
})
export class GameStoreService {
    private readonly game = signal<Game | null>(null);
    private readonly currentTurnPlayerId = signal<string | null>(null);
    private readonly countdownValue = signal<number>(0);
    private readonly availableMoves = signal<Coordinate[]>([]);
    private readonly currentTime = signal<number>(Date.now());

    constructor() {
        setInterval(() => {
            this.currentTime.set(Date.now());
        }, MILLISECONDS_PER_SECOND);
    }

    readonly currentTurnPlayer = computed(() => {
        const game = this.game();
        const playerId = this.currentTurnPlayerId();
        if (!game || !playerId) return null;

        return findPlayerById(playerId, game);
    });

    readonly currentPlayerCount = computed(() => {
        const game = this.game();
        return game?.players.filter((player) => !player.state.hasLeftGame).length ?? 0;
    });

    readonly gameDuration = computed(() => {
        const game = this.game();
        if (!game || !game.startedAtMs) return 0;

        const end = game.endedAtMs ?? this.currentTime();
        return Math.max(0, Math.floor((end - game.startedAtMs) / MILLISECONDS_PER_SECOND));
    });

    getGame(): Signal<Game | null> {
        return this.game.asReadonly();
    }

    getCurrentTurnPlayerId(): Signal<string | null> {
        return this.currentTurnPlayerId.asReadonly();
    }

    getAvailableMoves(): Signal<Coordinate[]> {
        return this.availableMoves.asReadonly();
    }

    getCountdown(): Signal<number> {
        return this.countdownValue.asReadonly();
    }

    isDebugMode(): boolean {
        return this.game()?.debugMode ?? false;
    }

    setGame(game: Game): void {
        this.game.set(game);
    }

    setEndedAtMs(endedAtMs: number): void {
        const currentGame = this.game();
        if (!currentGame) return;
        this.game.set({ ...currentGame, endedAtMs });
    }

    setCurrentTurnPlayerId(playerId: string | null): void {
        this.currentTurnPlayerId.set(playerId);
    }

    setCountdownValue(countdown: number): void {
        this.countdownValue.set(countdown);
    }

    setAvailableMoves(moves: Coordinate[]): void {
        this.availableMoves.set(moves);
    }

    setDebugMode(isDebugMode: boolean): void {
        const currentGame = this.game();
        if (!currentGame) return;
        this.game.set({ ...currentGame, debugMode: isDebugMode });
    }

    updatePlayers(players: Player[]): void {
        const currentGame = this.game();
        if (!currentGame) return;
        this.game.set({ ...currentGame, players });
    }

    setEndedAtMs(endedAtMs: number): void {
        const currentGame = this.game();
        if (!currentGame) return;
        this.game.set({ ...currentGame, endedAtMs });
    }

    preserveTurnOrderAndSetGame(game: Game): void {
        const currentTurnOrder = this.game()?.turnOrder;
        game.turnOrder = currentTurnOrder ?? game.turnOrder;
        this.game.set(game);
    }
}
