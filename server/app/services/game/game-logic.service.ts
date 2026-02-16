import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Injectable } from '@nestjs/common';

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
        // Initialize starting positions
        // Initialize turn order
    }
}
