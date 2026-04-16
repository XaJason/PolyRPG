import { InternalGameOverPayload } from '@app/common/interfaces/events/domain-event-payloads.interface';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { FullGame } from '@app/game/interfaces/full-game.interface';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { emitAsyncWithErrorHandling } from '@app/utils/event-emitter.utils';
import { findPlayerById } from '@app/utils/game/game-player-query.utils';
import { MILLISECONDS_PER_SECOND } from '@common/common.constants';
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';

@Injectable()
export class WinnerService {
    private readonly logger = new Logger(WinnerService.name);

    constructor(
        private readonly socketEmitService: SocketEmitService,
        private readonly gameStoreService: GameStoreService,
        private readonly eventEmitter: EventEmitter2,
    ) {}

    handleGameOver(fullGame: FullGame, winnerPlayerIds: string[], turnPlayerId?: string): void {
        const stats = this.ensureGameStatsInitialized(fullGame);
        this.incrementTurnCounter(fullGame, turnPlayerId);

        if (fullGame.startedAtMs) {
            fullGame.endedAtMs = Date.now();
            stats.durationInSeconds = Math.max(0, Math.floor((fullGame.endedAtMs - fullGame.startedAtMs) / MILLISECONDS_PER_SECOND));
        }

        // Keep the canonical in-memory game aligned with the final emitted snapshot.
        this.gameStoreService.updateGameState(fullGame.id, fullGame);

        try {
            this.socketEmitService.emitGameOver(fullGame.id, {
                winnerPlayerIds,
                durationInSeconds: stats.durationInSeconds ?? 0,
                endedAtMs: fullGame.endedAtMs,
            });
        } catch (err) {
            this.logger.error("Échec de l'émission de fin de partie", err as Error);
        }

        try {
            this.gameStoreService.clearFinishedGame(fullGame.id);
            emitAsyncWithErrorHandling(this.eventEmitter, this.logger, DomainEvents.GameOver, {
                gameId: fullGame.id,
            } satisfies InternalGameOverPayload);
        } catch (err) {
            this.logger.error('Échec du nettoyage de la partie terminée', err as Error);
        }
    }

    private incrementTurnCounter(fullGame: FullGame, turnPlayerId?: string): void {
        const playerId = turnPlayerId ?? fullGame.turnOrder[fullGame.currentPlayerIndex];
        if (!playerId) {
            return;
        }

        const playerInTurn = findPlayerById(playerId, fullGame);
        if (!playerInTurn) {
            return;
        }

        playerInTurn.stats.numberOfTurns++;
    }

    private ensureGameStatsInitialized(fullGame: FullGame): FullGame['stats'] {
        if (fullGame.stats) {
            return fullGame.stats;
        }

        fullGame.stats = {
            durationInSeconds: 0,
            usedSanctuariesPercentage: 0,
            usedDoorsPercentage: 0,
            flagHoldersCount: 0,
            globalVisitedTilesPercentage: 0,
        };

        return fullGame.stats;
    }
}
