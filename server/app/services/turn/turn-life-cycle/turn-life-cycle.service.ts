import { ErrorSchema } from '@app/common/interfaces/error.interface';
import { TurnState } from '@app/enum/turn-state.enum';
import { FullGame } from '@app/game/interfaces/full-game.interface';
import { GameCtfService } from '@app/services/game/ctf/game-ctf.service';
import { GameSanctuaryService } from '@app/services/game/sanctuary/game-sanctuary.service';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { VirtualPlayerTurnService } from '@app/services/game/virtual-player/virtual-player-turn.service';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { TurnTimeFactoryService } from '@app/services/turn/turn-time/turn-time.factory.service';
import { TurnTimeService } from '@app/services/turn/turn-time/turn-time.service';
import { computeReachableTiles } from '@app/utils/game/game-movement-reachability.utils';
import { findPlayerById, isPlayerInTurn } from '@app/utils/game/game-player-query.utils';
import { hasUsableAction } from '@app/utils/game/game-turn-action.utils';
import { ErrorType } from '@common/enum/error-type.enum';
import { Game } from '@common/interface/game.interface';
import { Injectable, Logger } from '@nestjs/common';
import { Subscription } from 'rxjs/internal/Subscription';

// AI use declaration
// AI was used to refactor the turn lifecycle management into its own service to reduce the size of the GameLogicService.
@Injectable()
export class TurnLifecycleService {
    private turnManagers = new Map<string, TurnTimeService>();
    private subscriptions = new Map<string, Subscription>();
    private logger = new Logger(TurnLifecycleService.name);

    // eslint-disable-next-line max-params -- Lifecycle orchestration spans movement, sanctuary, socket emissions, and CTF flow services.
    constructor(
        private readonly gameStoreService: GameStoreService,
        private readonly socketEmitService: SocketEmitService,
        private readonly playerService: PlayerService,
        private readonly gameSanctuaryService: GameSanctuaryService,
        private readonly turnTimeFactoryService: TurnTimeFactoryService,
        private readonly gameCtfService: GameCtfService,
        private readonly virtualPlayerTurnService: VirtualPlayerTurnService,
    ) {}

    async initTimer(gameId: string): Promise<void> {
        const timer = await this.turnTimeFactoryService.create(gameId);
        this.turnManagers.set(gameId, timer);

        const sub = timer.phase$.subscribe((phase) => {
            void this.handleTurnPhase(phase, gameId).catch((error) => {
                const trace = error instanceof Error ? error.stack : undefined;
                this.logger.error(`Turn phase error ${gameId}`, trace);
                this.cleanup(gameId);
            });
        });
        this.subscriptions.set(gameId, sub);
    }

    cleanup(gameId: string): void {
        this.virtualPlayerTurnService.cancelVirtualTurnExecution(gameId);
        this.subscriptions.get(gameId)?.unsubscribe();
        this.subscriptions.delete(gameId);
        this.turnManagers.get(gameId)?.destroy();
        this.turnManagers.delete(gameId);
    }

    async startTurn(game: Game): Promise<void> {
        if (!this.resetCurrentTurnResources(game)) return;
        await this.gameStoreService.updateGame(game);
        this.startingTurnPhase(game);
        this.turnManagers.get(game.id)?.startTurn();
    }

    endTurn(game: Game, playerId: string): void {
        if (!isPlayerInTurn(playerId, game)) return;
        this.virtualPlayerTurnService.cancelVirtualTurnExecution(game.id);
        this.turnManagers.get(game.id)?.endTurn();
    }

    endTurnTimer(gameId: string): void {
        this.virtualPlayerTurnService.cancelVirtualTurnExecution(gameId);
        this.turnManagers.get(gameId)?.endTurn();
    }

    pause(gameId: string): void {
        this.turnManagers.get(gameId)?.pause();
    }

    resume(gameId: string): void {
        this.turnManagers.get(gameId)?.resume();
    }

    emitCurrentTurnMoves(game: Game): void {
        const playerId = game.turnOrder[game.currentPlayerIndex];
        const player = findPlayerById(playerId, game);
        if (!player) return;

        const socketId = this.playerService.getSocketIdFromPlayerId(game.id, playerId);
        if (!socketId) return;

        const moves = computeReachableTiles(game, player);
        this.socketEmitService.emitMoves(socketId, { moves });
    }

    private async handleTurnPhase(phase: TurnState, gameId: string): Promise<void> {
        if (phase === TurnState.Starting) return;

        let game: FullGame;
        try {
            game = await this.gameStoreService.getFullGame(gameId);
        } catch {
            this.cleanup(gameId);
            return;
        }

        switch (phase) {
            case TurnState.Active:
                this.activeTurnPhase(game);
                break;
            case TurnState.Ended:
                await this.endingTurnPhase(game);
                break;
        }
    }

    // This method initializes the information that will be sent to the client to display
    // the starting turn phase
    private startingTurnPhase(game: Game): void {
        const playerId = game.turnOrder[game.currentPlayerIndex];
        const player = findPlayerById(playerId, game);
        if (!player) return;

        const moves = computeReachableTiles(game, player);
        const socketId = this.playerService.getSocketIdFromPlayerId(game.id, playerId);
        if (socketId) {
            this.socketEmitService.emitMoves(socketId, { moves });
        }

        this.socketEmitService.emitTurnStarting(game.id, { playerInTurnId: playerId });
        this.socketEmitService.emitLog(game.id, {
            log: {
                text: `Début du tour de ${player.name}.`,
                playersInvolved: [player.name],
                time: new Date().toISOString(),
            },
        });
    }

    private activeTurnPhase(game: Game): void {
        const playerId = game.turnOrder[game.currentPlayerIndex];
        if (!playerId) return;

        const player = findPlayerById(playerId, game);
        if (!player) return;

        this.socketEmitService.emitTurnStarted(game.id, { currentTurnPlayerId: playerId });

        const hasMoves = computeReachableTiles(game, player).length > 0;
        const hasActions = hasUsableAction(game, player);
        if (!hasMoves && !hasActions) {
            this.endTurn(game, playerId);
            return;
        }

        if (player.isVirtual) {
            void this.virtualPlayerTurnService.executeVirtualTurn(game.id, player.id);
        }
    }

    private async endingTurnPhase(game: Game): Promise<void> {
        this.virtualPlayerTurnService.cancelVirtualTurnExecution(game.id);
        this.gameCtfService.resolveTransferRefused(game);
        this.socketEmitService.emitTurnEnded(game.id);

        const playerId = game.turnOrder[game.currentPlayerIndex];
        const socketId = this.playerService.getSocketIdFromPlayerId(game.id, playerId);
        if (socketId) {
            this.socketEmitService.emitMoves(socketId, { moves: [] });
        }

        if (game.turnOrder.length === 0) {
            this.cleanup(game.id);
            return;
        }

        const player = findPlayerById(playerId, game);
        if (player) {
            player.stats.numberOfTurns++;
            this.gameSanctuaryService.updateEndingPlayerCombatSanctuaryBonus(player);
            this.resetPlayerTurnResources(player);
        }

        this.gameSanctuaryService.decrementSanctuaryCooldowns(game);

        game.currentPlayerIndex = (game.currentPlayerIndex + 1) % game.turnOrder.length;

        await this.gameStoreService.updateGame(game).catch((error: ErrorSchema) => {
            if (error.type !== ErrorType.NotFound) {
                this.logger.error(`Échec de la mise à jour de la partie ${game.id}: ${error.message}`);
                this.cleanup(game.id);
            }
        });

        this.socketEmitService.emitUpdateGame({ game });
        await this.startTurn(game);
    }

    private resetCurrentTurnResources(game: Game): boolean {
        const playerId = game.turnOrder[game.currentPlayerIndex];
        const player = findPlayerById(playerId, game);
        if (!player) return false;
        this.resetPlayerTurnResources(player);
        return true;
    }

    private resetPlayerTurnResources(player: NonNullable<ReturnType<typeof findPlayerById>>): void {
        player.state.remainingMoves = player.specs.speed;
        player.state.remainingActions = 1;
    }
}
