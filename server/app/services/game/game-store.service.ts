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
import { FullGame } from '@app/model/schema/full-game.schema';
import { NewPlayerInfoDto } from '@app/model/dto/player/new-player-info.dto';

@Injectable()
export class GameStoreService {
    static readonly gameNotFoundMessage = "Le jeu spécifié n'existe pas";
    static readonly gameMapPreviewNotFoundMessage = "La carte de jeu spécifiée n'existe pas ou n'a pas d'image de prévisualisation";
    static readonly gameIsFullMessage = 'Le jeu est complet et ne peut pas accueillir de nouveaux joueurs';
    static readonly gameIsStartedMessage = 'Le jeu a déjà commencé et ne peut pas accueillir de nouveaux joueurs';

    private games: Map<string, FullGame> = new Map();

    constructor(
        private readonly gameMapService: GameMapService,
        private readonly playerService: PlayerService,
    ) {}

    private generateGameId(): string {
        return randomUUID();
    }

    private async getFullGame(gameId: string): Promise<FullGame> {
        const game = this.games.get(gameId);
        if (!game) {
            return Promise.reject({ type: ErrorType.NotFound, message: GameStoreService.gameNotFoundMessage } as ErrorSchema);
        }

        return game;
    }

    private updateTurnOrder(game: FullGame): void {
        if (game.players.length <= 1) {
            game.turnOrder = [];
            return;
        }

        const turnOrder = game.players.map((player) => player.id);
        // Shuffle the turn order https://www.geeksforgeeks.org/dsa/shuffle-a-given-array-using-fisher-yates-shuffle-algorithm/
        for (let i = turnOrder.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [turnOrder[i], turnOrder[j]] = [turnOrder[j], turnOrder[i]];
        }
        game.turnOrder = turnOrder;
    }

    async createGame(host: NewPlayerInfoDto, gameMapId: string): Promise<string> {
        const gameId = this.generateGameId();
        const [gameMap, previewImage] = await Promise.all([
            this.gameMapService.getGameMap(gameMapId),
            this.gameMapService.getGameMapPreviewImage(gameMapId),
        ]);

        if (!gameMap) {
            return Promise.reject({ type: ErrorType.NotFound, message: GameMapService.gameMapNotFoundMessage } as ErrorSchema);
        }

        if (!previewImage) {
            return Promise.reject({ type: ErrorType.NotFound, message: GameStoreService.gameMapPreviewNotFoundMessage } as ErrorSchema);
        }

        const player = await this.playerService.createPlayer(host, true);

        const game: FullGame = {
            id: gameId,
            isStarted: false,
            players: [player],
            maxPlayers: MAP_SIZES_INFOS[gameMap.mapSize].maxPlayers,
            minPlayers: MAP_SIZES_INFOS[gameMap.mapSize].minPlayers,
            gameMap,
            debugMode: false,
            currentPlayerIndex: 0,
            turnOrder: [],
            previewImage: previewImage.previewImage,
        };

        this.games.set(gameId, game);
        return gameId;
    }

    async deleteGame(gameId: string): Promise<void> {
        const res = this.games.delete(gameId);

        if (res) return Promise.resolve();

        return Promise.reject({ type: ErrorType.NotFound, message: GameStoreService.gameNotFoundMessage } as ErrorSchema);
    }

    async addPlayerToGame(playerInfo: NewPlayerInfoDto, gameId: string): Promise<void> {
        const game = await this.getFullGame(gameId);

        if (game.isStarted) {
            return Promise.reject({ type: ErrorType.Conflict, message: GameStoreService.gameIsStartedMessage } as ErrorSchema);
        }

        if (game.players.length >= game.maxPlayers) {
            return Promise.reject({ type: ErrorType.Conflict, message: GameStoreService.gameIsFullMessage } as ErrorSchema);
        }

        const player = await this.playerService.createPlayer(playerInfo, false);

        const error = await this.playerService.canInsertPlayer(player, game.players);
        if (error) {
            return Promise.reject(error);
        }

        game.players.push(player);
        this.updateTurnOrder(game);
        this.games.set(gameId, game);
    }

    async getAllGames(): Promise<GameInfoDto[]> {
        const availableGames = Array.from(this.games.values()).filter((game) => !game.isStarted);
        return plainToInstance(GameInfoDto, availableGames, { excludeExtraneousValues: true });
    }

    async getGame(gameId: string): Promise<GameDto> {
        const game = await this.getFullGame(gameId);

        return plainToInstance(GameDto, game, { excludeExtraneousValues: true });
    }

    async getGameInfo(gameId: string): Promise<GameInfoDto> {
        const game = await this.getGame(gameId);

        return plainToInstance(GameInfoDto, game, { excludeExtraneousValues: true });
    }

    async getGamePreviewImage(gameId: string): Promise<string> {
        const game = await this.getFullGame(gameId);

        return game.previewImage;
    }

    async updateGame(game: UpdateGameDto): Promise<void> {
        game = plainToInstance(UpdateGameDto, game, { excludeExtraneousValues: true });
        const dtoErrors = await validate(game);
        if (dtoErrors.length > 0)
            return Promise.reject({
                type: ErrorType.Validation,
                message: dtoErrors.map((e) => Object.values(e.constraints || {}).join(', ')).join('; '),
            } as ErrorSchema);

        const existingGame = await this.getFullGame(game.id);

        const updateEntries = Object.entries(game).filter(([, value]) => value !== undefined);
        const updatedGame = Object.assign({}, existingGame, Object.fromEntries(updateEntries));
        this.games.set(game.id, updatedGame);
    }
}
