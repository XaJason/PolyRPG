import { Game } from '@common/interface/game.interface';
import { PlayerInfo } from '@common/interface/player.interface';
import { Injectable } from '@nestjs/common';
import { GameMapService } from '@app/services/game-map/game-map.service';
import { randomUUID } from 'crypto';
import { MAP_SIZES_INFOS } from '@common/constants';
import { ErrorType } from '@common/enum/error-type.enum';
import { GameInfoDto } from '@app/model/dto/game/game-info.dto';
import { plainToInstance } from 'class-transformer';
import { GameDto } from '@app/model/dto/game/game.dto';
import { PlayerService } from '@app/services/player/player.service';

@Injectable()
export class GameStoreService {
    private games: Map<string, Game> = new Map();

    constructor(
        private readonly gameMapService: GameMapService,
        private readonly playerService: PlayerService,
    ) {}

    generateGameId(): string {
        return randomUUID();
    }

    async createGame(host: PlayerInfo, gameMapId: string): Promise<string> {
        const gameId = this.generateGameId();
        const gameMap = await this.gameMapService.getGameMap(gameMapId);

        if (!gameMap) {
            return Promise.reject({ type: ErrorType.NotFound, message: GameMapService.gameMapNotFoundMessage });
        }

        const player = this.playerService.createPlayer(host, true);

        gameMap.previewImage = null; // Remove preview image to save memory

        const game: Game = {
            id: gameId,
            isStarted: false,
            players: [player],
            maxPlayers: MAP_SIZES_INFOS[gameMap.mapSize].maxPlayers,
            minPlayers: MAP_SIZES_INFOS[gameMap.mapSize].minPlayers,
            gameMap,
            debugMode: false,
            currentPlayerIndex: 0,
            turnOrder: [],
        };

        this.games.set(gameId, game);
        return gameId;
    }

    deleteGame(gameId: string): void {
        this.games.delete(gameId);
    }

    getAllGames(): GameInfoDto[] {
        return plainToInstance(GameInfoDto, Array.from(this.games.values()), { excludeExtraneousValues: true });
    }

    getGame(gameId: string): GameDto | null {
        const game = this.games.get(gameId);
        if (!game) {
            return null;
        }

        return plainToInstance(GameDto, game, { excludeExtraneousValues: true });
    }

    getGameInfo(gameId: string): GameInfoDto | null {
        const game = this.getGame(gameId);
        if (!game) {
            return null;
        }

        return plainToInstance(GameInfoDto, game, { excludeExtraneousValues: true });
    }

    updateGame(game: Game): void {
        this.games.set(game.id, game);
    }
}
