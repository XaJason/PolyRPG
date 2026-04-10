import { ON_EVENT_OPTIONS } from '@app/constants/event.constants';
import { GAME_JOIN_TIMEOUT_DELAY_MS } from '@app/constants/game-join.constants';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { GameJoinedPayload } from '@app/model/schema/events/domain-event-payloads.interface';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { Game } from '@common/interface/game.interface';
import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter/dist/decorators/on-event.decorator';
import { firstValueFrom, timer } from 'rxjs';

// AI use declaration
// This service was made with the use of AI

interface GameJoinContext {
    gameId: string;
    resolve: (() => void) | null;
}

@Injectable()
export class GameJoinService {
    private gameJoinedByGame = new Map<string, Set<string>>();
    private gameJoinContexts = new Map<string, GameJoinContext>();

    constructor(
        private readonly gameStoreService: GameStoreService,
        private readonly socketEmitService: SocketEmitService,
    ) {}

    @OnEvent(DomainEvents.GameJoined, ON_EVENT_OPTIONS)
    async handleGameJoined(data: GameJoinedPayload): Promise<void> {
        const joins = this.gameJoinedByGame.get(data.gameId);

        if (!joins) return;
        joins.add(data.playerId);

        const context = this.gameJoinContexts.get(data.gameId);
        if (!context) return;

        const game = await this.gameStoreService.getGame(data.gameId);

        if (!this.hasAllRequiredPlayersJoined(joins, game)) return;

        context.resolve?.();
        context.resolve = null;
    }

    private async initializeGameJoinTracking(gameId: string): Promise<void> {
        this.gameJoinedByGame.set(gameId, new Set());
    }

    async waitForAllPlayersGameJoined(gameId: string, game: Game): Promise<void> {
        await this.initializeGameJoinTracking(gameId);
        this.socketEmitService.emitGameStarting(game.id, { initialGame: game });

        const joins = this.gameJoinedByGame.get(gameId);

        if (!joins) return;
        if (this.hasAllRequiredPlayersJoined(joins, game)) return;

        const allPlayersJoinedPromise = new Promise<void>((resolve) => {
            this.gameJoinContexts.set(gameId, { gameId, resolve });
        });

        const timeoutPromise = firstValueFrom(timer(GAME_JOIN_TIMEOUT_DELAY_MS));
        return Promise.race([allPlayersJoinedPromise, timeoutPromise]) as Promise<void>;
    }

    cleanupGameJoin(gameId: string): void {
        this.gameJoinedByGame.delete(gameId);
        this.gameJoinContexts.delete(gameId);
    }

    private hasAllRequiredPlayersJoined(joins: Set<string>, game: Game): boolean {
        const requiredPlayerIds = game.players.filter((player) => !player.isVirtual).map((player) => player.id);
        if (requiredPlayerIds.length === 0) {
            return true;
        }

        return requiredPlayerIds.every((playerId) => joins.has(playerId));
    }
}
