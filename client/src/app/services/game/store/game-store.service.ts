import { Injectable, Signal, computed, inject, signal } from '@angular/core';
import { MOVEMENTS } from '@common/constants';
import { Direction } from '@common/enum/direction.enum';
import { findPlayerById } from '@app/utils/player-lookup.utils';
import { PlayerService } from '@app/services/player/player.service';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';

const ATTACK_DIRECTIONS: Direction[] = [Direction.Up, Direction.Right, Direction.Down, Direction.Left];

@Injectable({
    providedIn: 'root',
})
export class GameStoreService {
    private readonly playerService = inject(PlayerService);
    private readonly game = signal<Game | null>(null);
    private readonly currentTurnPlayerId = signal<string | null>(null);
    private readonly countdownValue = signal<number>(0);
    private readonly availableMoves = signal<Coordinate[]>([]);
    private readonly isPreTurnNotificationVisible = signal(false);
    private readonly isActionTargetSelectionActive = signal(false);
    private readonly isGameReady = signal(false);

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

    readonly selfPlayer = computed(() => {
        const currentGame = this.game();
        const selfId = this.playerService.getPlayer()?.id;
        if (!currentGame || !selfId) return null;

        return currentGame.players.find((player) => player.id === selfId) ?? null;
    });

    readonly isSelfInTurn = computed(() => {
        return this.currentTurnPlayerId() === this.selfPlayer()?.id;
    });

    readonly canInteractDuringTurn = computed(() => {
        return this.isSelfInTurn() && !this.isPreTurnNotificationVisible();
    });

    readonly actionTargetTiles = computed(() => {
        const selfPosition = this.selfPlayer()?.state.position;
        if (!selfPosition) return [];

        return ATTACK_DIRECTIONS.map((direction) => this.getCoordinateForDirection(selfPosition, direction)).filter((coordinate) =>
            this.hasEnemyAt(coordinate),
        );
    });

    readonly hasAttackableAdjacentEnemy = computed(() => {
        const selfPosition = this.selfPlayer()?.state.position;
        if (!selfPosition || !this.game()) return false;

        return ATTACK_DIRECTIONS.some((direction) => {
            const targetCoordinate = this.getCoordinateForDirection(selfPosition, direction);
            return this.hasEnemyAt(targetCoordinate);
        });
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

    getIsPreTurnNotificationVisible(): Signal<boolean> {
        return this.isPreTurnNotificationVisible.asReadonly();
    }

    getIsActionTargetSelectionActive(): Signal<boolean> {
        return this.isActionTargetSelectionActive.asReadonly();
    }

    getIsGameReady(): Signal<boolean> {
        return this.isGameReady.asReadonly();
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

    setAvailableMoves(moves: Coordinate[]): void {
        this.availableMoves.set(moves);
    }

    setIsPreTurnNotificationVisible(value: boolean): void {
        this.isPreTurnNotificationVisible.set(value);
    }

    setIsActionTargetSelectionActive(value: boolean): void {
        this.isActionTargetSelectionActive.set(value);
    }

    toggleIsActionTargetSelectionActive(): void {
        this.isActionTargetSelectionActive.update((value) => !value);
    }

    setIsGameReady(value: boolean): void {
        this.isGameReady.set(value);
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

    preserveTurnOrderAndSetGame(game: Game): void {
        const currentTurnOrder = this.game()?.turnOrder;
        game.turnOrder = currentTurnOrder ?? game.turnOrder;
        this.game.set(game);
    }

    private hasEnemyAt(targetCoordinate: Coordinate): boolean {
        const self = this.selfPlayer();
        const currentGame = this.game();
        if (!self || !currentGame) return false;

        return currentGame.players.some((player) => {
            const position = player.state.position;
            if (!position) return false;

            const isEnemyAtPosition = position.x === targetCoordinate.x && position.y === targetCoordinate.y;
            return isEnemyAtPosition && player.id !== self.id && !player.state.hasLeftGame;
        });
    }

    private getCoordinateForDirection(position: Coordinate, direction: Direction): Coordinate {
        const movement = MOVEMENTS[direction];
        return {
            x: position.x + movement.x,
            y: position.y + movement.y,
        };
    }
}
