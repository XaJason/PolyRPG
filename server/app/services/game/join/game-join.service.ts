import { ON_EVENT_OPTIONS } from '@app/constants/event.constants';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { GameJoinedPayload } from '@app/model/schema/events/domain-event-payloads.interface';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter/dist/decorators/on-event.decorator';
import { Game } from '@common/interface/game.interface';

// AI use declaration
// This service was made with the use of AI

interface GameJoinContext {
    gameId: string;
    resolve: () => void;
}

@Injectable()
export class GameJoinService {
    private gameJoinedByGame = new Map<string, Set<string>>();
    private gameJoinContexts = new Map<string, GameJoinContext>();

    constructor(private readonly gameStoreService: GameStoreService) {}

    @OnEvent(DomainEvents.GameJoined, ON_EVENT_OPTIONS)
    async handleGameJoined(data: GameJoinedPayload): Promise<void> {
        const joins = this.gameJoinedByGame.get(data.gameId);
        if (!joins) {
            return;
        }

        joins.add(data.playerId);

        const context = this.gameJoinContexts.get(data.gameId);
        if (context) {
            const game = await this.gameStoreService.getGame(data.gameId);
            if (joins.size === game.players.length) {
                context.resolve?.();
                context.resolve = null;
            }
        }
    }

    async initializeGameJoinTracking(gameId: string): Promise<void> {
        this.gameJoinedByGame.set(gameId, new Set());
    }

    async waitForAllPlayersGameJoined(gameId: string, game: Game): Promise<void> {
        const joins = this.gameJoinedByGame.get(gameId);
        if (!joins) return;

        if (joins.size === game.players.length) {
            return Promise.resolve();
        }

        return new Promise<void>((resolve) => {
            let context = this.gameJoinContexts.get(gameId);
            if (!context) {
                context = { gameId, resolve };
                this.gameJoinContexts.set(gameId, context);
            }
            context.resolve = resolve;
        });
    }

    cleanupGameJoin(gameId: string): void {
        this.gameJoinedByGame.delete(gameId);
        this.gameJoinContexts.delete(gameId);
    }
}
