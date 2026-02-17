import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Injectable } from '@nestjs/common';
import { getStartingPositions } from '@app/utils/starting-position-finder.util';
import { RANDOM_PLAYER_SORTING_FACTOR } from '@common/constants';

@Injectable()
export class GameLogicService {
    private game: Game;
    private players: Player[];
    private startingPositions: Map<string, Coordinate>;

    constructor(gameToManage: Game) {
        this.game = gameToManage;
        this.players = gameToManage.players;
    }

    private initializeGame() {
        this.assignStartingPositions();
        this.initializeTurnOrder();
    }

    private initializeTurnOrder(): void {
        // AI use declaration : sort based on speed
        const sortedTurnOrder = [...this.players].sort((a, b) => {
            const speedDiff = b.stats.speed - a.stats.speed;
            return speedDiff !== 0 ? speedDiff : Math.random() - RANDOM_PLAYER_SORTING_FACTOR;
        });

        this.game.turnOrder = sortedTurnOrder.map((player) => player.id);
        this.game.currentPlayerIndex = 0;
    }

    private assignStartingPositions(): void {
        const availablePositions = getStartingPositions(this.game.gameMap);
        const shuffledPositions = availablePositions.sort(() => Math.random() - RANDOM_PLAYER_SORTING_FACTOR);

        for (let i = 0; i < this.players.length; i++) {
            this.startingPositions.set(this.players[i].id, shuffledPositions[i]);
        }
    }
}
