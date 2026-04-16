import { Injectable, Signal, computed, signal } from '@angular/core';
import { GamePageUtils } from '@app/utils/game-page.utils';
import { findPlayerById } from '@app/utils/player-lookup.utils';
import { MILLISECONDS_PER_SECOND, POSTURE_SELECTION_TIMEOUT_DELAY } from '@common/common.constants';
import { GameType } from '@common/enum/game-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { CombatInfoPayload } from '@common/interface/socket-emit-payloads.interface';

@Injectable({
    providedIn: 'root',
})
export class GameStoreService {
    private readonly game = signal<Game | null>(null);
    private readonly currentTurnPlayerId = signal<string | null>(null);
    private readonly countdownValue = signal<number>(0);
    private readonly combatCountdownValue = signal<number>(POSTURE_SELECTION_TIMEOUT_DELAY);
    private readonly availableMoves = signal<Coordinate[]>([]);
    private readonly combatActive = signal<boolean>(false);
    private readonly playersInCombat = signal<Player[] | null>(null);
    private readonly combatInfo = signal<CombatInfoPayload | null>(null);
    private readonly currentTime = signal<number>(Date.now());

    constructor() {
        setInterval(() => {
            this.currentTime.set(Date.now());
        }, MILLISECONDS_PER_SECOND);
    }

    private readonly currentTurnPlayerSignal = computed(() => {
        const game = this.game();
        const playerId = this.currentTurnPlayerId();
        if (!game || !playerId) return null;

        return findPlayerById(playerId, game);
    });

    private readonly currentPlayerCountSignal = computed(() => {
        const game = this.game();
        return game?.players.filter((player) => !player.state.hasLeftGame).length ?? 0;
    });

    readonly startPointOwnerByKeyMap = computed(() => {
        const startPointOwnerByKey = new Map<string, Player>();

        const game = this.game();
        if (game === null) return undefined;
        if (game.gameMap.gameType !== GameType.Ctf) return undefined;

        for (const player of game.players) {
            const startingPoint = player.state.startingPoint;
            if (startingPoint === undefined || player.state.hasLeftGame) continue;

            const key = GamePageUtils.buildCoordinateKey(startingPoint);
            startPointOwnerByKey.set(key, player);
        }

        return startPointOwnerByKey;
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

    getCurrentTurnPlayer(): Signal<Player | null> {
        return this.currentTurnPlayerSignal;
    }

    getCurrentPlayerCount(): Signal<number> {
        return this.currentPlayerCountSignal;
    }

    getAvailableMoves(): Signal<Coordinate[]> {
        return this.availableMoves.asReadonly();
    }

    getPlayersInCombat(): Signal<Player[] | null> {
        return this.playersInCombat.asReadonly();
    }

    getCountdown(): Signal<number> {
        return this.countdownValue.asReadonly();
    }

    getCombatCountdown(): Signal<number> {
        return this.combatCountdownValue.asReadonly();
    }

    isDebugMode(): boolean {
        return this.game()?.debugMode ?? false;
    }

    setGame(game: Game): void {
        this.game.set(game);
    }

    setCurrentTurnPlayerId(playerId: string | null): void {
        this.currentTurnPlayerId.set(playerId);
    }

    setCountdownValue(countdown: number): void {
        this.countdownValue.set(countdown);
    }

    setCombatCountdownValue(countdown: number): void {
        this.combatCountdownValue.set(countdown);
    }

    setAvailableMoves(moves: Coordinate[]): void {
        this.availableMoves.set(moves);
    }

    setCombatInfo(info: CombatInfoPayload): void {
        this.combatInfo.set(info);

        this.updatePlayers(info.players);

        const currentPlayersInCombat = this.playersInCombat();
        if (!currentPlayersInCombat) return;

        const updatedPlayersInCombat = currentPlayersInCombat
            .map((playerInCombat) => info.players.find((player) => player.id === playerInCombat.id))
            .filter((player): player is Player => player !== undefined);

        if (updatedPlayersInCombat.length === currentPlayersInCombat.length) {
            this.playersInCombat.set(updatedPlayersInCombat);
        }
    }

    getCombatInfo(): Signal<CombatInfoPayload | null> {
        return this.combatInfo.asReadonly();
    }

    isCombatActive(): Signal<boolean> {
        return this.combatActive.asReadonly();
    }

    setCombatActive(isActive: boolean): void {
        this.combatActive.set(isActive);
    }

    setPlayersInCombat(players: Player[]): void {
        this.playersInCombat.set(players);
    }

    clearCombatInfo(): void {
        this.combatInfo.set(null);
    }

    clearPlayersInCombat(): void {
        this.playersInCombat.set(null);
    }

    resetCombatCountdown(): void {
        this.combatCountdownValue.set(POSTURE_SELECTION_TIMEOUT_DELAY);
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
        const currentGame = this.game();
        const currentTurnOrder = currentGame?.turnOrder;

        this.game.set({
            ...game,
            turnOrder: currentTurnOrder ?? game.turnOrder,
            startedAtMs: game.startedAtMs ?? currentGame?.startedAtMs,
            endedAtMs: game.endedAtMs ?? currentGame?.endedAtMs,
        });
    }
}
