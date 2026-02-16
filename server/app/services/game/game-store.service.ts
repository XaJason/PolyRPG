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
import { validate } from 'class-validator';
import { ErrorSchema } from '@app/model/schema/error.schema';
import { UpdateGameDto } from '@app/model/dto/game/update-game.dto';

@Injectable()
export class GameStoreService {
    static readonly gameNotFoundMessage = "Le jeu spécifié n'existe pas";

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

        const player = await this.playerService.createPlayer(host, true);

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

    async deleteGame(gameId: string): Promise<boolean> {
        return this.games.delete(gameId);
    }

    async getAllGames(): Promise<GameInfoDto[]> {
        return plainToInstance(GameInfoDto, Array.from(this.games.values()), { excludeExtraneousValues: true });
    }

    async getGame(gameId: string): Promise<GameDto> {
        const game = this.games.get(gameId);
        if (!game) {
            return Promise.reject({ type: ErrorType.NotFound, message: GameStoreService.gameNotFoundMessage } as ErrorSchema);
        }

        return plainToInstance(GameDto, game, { excludeExtraneousValues: true });
    }

    async getGameInfo(gameId: string): Promise<GameInfoDto> {
        const game = this.getGame(gameId);
        if (!game) {
            return Promise.reject({ type: ErrorType.NotFound, message: GameStoreService.gameNotFoundMessage } as ErrorSchema);
        }

        return plainToInstance(GameInfoDto, game, { excludeExtraneousValues: true });
    }

    async updateGame(game: UpdateGameDto): Promise<void> {
        game = plainToInstance(UpdateGameDto, game, { excludeExtraneousValues: true });
        const dtoErrors = await validate(game);
        if (dtoErrors.length > 0)
            return Promise.reject({
                type: ErrorType.Validation,
                message: dtoErrors.map((e) => Object.values(e.constraints || {}).join(', ')).join('; '),
            } as ErrorSchema);

        const existingGame = await this.getGame(game.id);
        if (!existingGame) {
            return Promise.reject({ type: ErrorType.NotFound, message: GameStoreService.gameNotFoundMessage });
        }

        const updateEntries = Object.entries(game).filter(([, value]) => value !== undefined);
        const updatedGame = Object.assign({}, existingGame, Object.fromEntries(updateEntries));
        this.games.set(game.id, updatedGame);
    }
}
