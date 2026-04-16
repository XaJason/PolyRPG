import { ON_EVENT_OPTIONS } from '@app/constants/event.constants';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { InternalGameOverPayload } from '@app/common/interfaces/events/domain-event-payloads.interface';
import { FullGame } from '@app/game/interfaces/full-game.interface';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { PlayerService } from '@app/services/player/player.service';
import { TurnLifecycleService } from '@app/services/turn/turn-life-cycle/turn-life-cycle.service';
import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';

@Injectable()
export class GameStoreCleanerService {
    private readonly logger = new Logger(GameStoreCleanerService.name);
    private isSweepRunning = false;
    private isSweepQueued = false;

    constructor(
        private readonly gameStoreService: GameStoreService,
        private readonly playerService: PlayerService,
        private readonly turnLifecycleService: TurnLifecycleService,
    ) {}

    @OnEvent(DomainEvents.PlayerSocketDisconnected, ON_EVENT_OPTIONS)
    @OnEvent(DomainEvents.PlayerKick, ON_EVENT_OPTIONS)
    @OnEvent(DomainEvents.GiveUp, ON_EVENT_OPTIONS)
    @OnEvent(DomainEvents.StartGame, ON_EVENT_OPTIONS)
    @OnEvent(DomainEvents.PlayerJoinedAvailableGamesRoom, ON_EVENT_OPTIONS)
    async handleJoinAvailableGamesRoom(): Promise<void> {
        await this.requestSweep();
    }

    @OnEvent(DomainEvents.GameOver, ON_EVENT_OPTIONS)
    handleGameOver(data: InternalGameOverPayload): void {
        this.turnLifecycleService.cleanup(data.gameId);
    }

    private async requestSweep(): Promise<void> {
        if (this.isSweepRunning) {
            this.isSweepQueued = true;
            return;
        }

        this.isSweepRunning = true;
        try {
            do {
                this.isSweepQueued = false;
                await this.runSweep();
            } while (this.isSweepQueued);
        } finally {
            this.isSweepRunning = false;
        }
    }

    private async runSweep(): Promise<void> {
        const games = this.gameStoreService.getAllFullGames();
        if (games.length === 0) {
            return;
        }

        const gamesToDelete = games.filter((game) => this.shouldDeleteGhostGame(game));
        for (const game of gamesToDelete) {
            await this.handleGame(game);
        }
    }

    private async handleGame(game: FullGame): Promise<void> {
        try {
            this.turnLifecycleService.cleanup(game.id);
            await this.gameStoreService.deleteGame(game.id);
            this.logger.warn(`Deleted ghost game ${game.id} during sweep`);
        } catch (error) {
            this.logger.warn(`Error while handling ghost game ${game.id} during sweep: ${error instanceof Error ? error.message : String(error)}`);
        }
    }

    private shouldDeleteGhostGame(game: FullGame): boolean {
        if (game.players.length === 0) return true;

        return game.isStarted ? this.handleStartedGame(game) : this.handleNonStartedGame(game);
    }

    private handleNonStartedGame(game: FullGame): boolean {
        const allPlayersDisconnected = game.players.every((player) => !this.playerService.hasSocketMappingForPlayer(game.id, player.id));
        if (allPlayersDisconnected) return true;

        const hasAHost = game.players.some((player) => player.isHost);
        if (!hasAHost) return true;

        return false;
    }

    private handleStartedGame(game: FullGame): boolean {
        const allPlayersMarkedAsLeft = game.players.every((player) => player.state.hasLeftGame);
        if (allPlayersMarkedAsLeft) return true;

        const hasActivePlayer = game.players.some(
            (player) => this.playerService.hasSocketMappingForPlayer(game.id, player.id) && !player.state.hasLeftGame,
        );

        return !hasActivePlayer;
    }
}
