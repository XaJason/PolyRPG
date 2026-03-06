import { Injectable } from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { GameMapService } from '@app/services/game-map/game-map.service';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { randomUUID } from 'crypto';
import { MAP_SIZES_INFOS } from '@common/constants';
import { ErrorType } from '@common/enum/error-type.enum';
import { GameInfoDto } from '@app/model/dto/game/game-info.dto';
import { GameDto } from '@app/model/dto/game/game.dto';
import { UpdateGameDto } from '@app/model/dto/game/update-game.dto';
import { NewPlayerInfoDto } from '@app/model/dto/player/new-player-info.dto';
import { ErrorSchema } from '@app/model/schema/error.schema';
import { FullGame } from '@app/model/schema/full-game.schema';
import { GameMapService } from '@app/services/game-map/game-map.service';
import { PlayerService } from '@app/services/player/player.service';
import { DtoHelper } from '@app/utils/dto-helper.util';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { InternalPlayerKickPayload, PlayerSocketDisconnectedPayload } from '@app/model/schema/events/domain-event-payloads.interface';
import { MAP_SIZES_INFOS } from '@common/constants';
import { ErrorType } from '@common/enum/error-type.enum';
import { CreateGameResponse } from '@common/interface/create-game-response.interface';
import { Player } from '@common/interface/player.interface';
import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';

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
        private readonly eventEmitter: EventEmitter2,
        private readonly socketEmitService: SocketEmitService,
    ) {}

    private generateGameId(): string {
        return randomUUID();
    }

    async getFullGame(gameId: string): Promise<FullGame> {
        const game = this.games.get(gameId);
        if (!game) {
            return Promise.reject({ type: ErrorType.NotFound, message: GameStoreService.gameNotFoundMessage } as ErrorSchema);
        }

        return game;
    }

    updateGameState(gameId: string, game: FullGame): void {
        this.games.set(gameId, game);
        this.socketEmitService.emitUpdateGame({ game });
        this.socketEmitService.emitAvailableGamesUpdate();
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

    async createGame(host: NewPlayerInfoDto, gameMapId: string): Promise<CreateGameResponse> {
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
            selectedAvatars: new Set([player.avatarIndex]),
        };

        this.games.set(gameId, game);

        this.socketEmitService.emitAvailableGamesUpdate();

        return { gameId, player };
    }

    async deleteGame(gameId: string): Promise<void> {
        const res = this.games.delete(gameId);

        if (res) {
            this.socketEmitService.emitAvailableGamesUpdate();
            return Promise.resolve();
        }

        return Promise.reject({ type: ErrorType.NotFound, message: GameStoreService.gameNotFoundMessage } as ErrorSchema);
    }

    async addPlayerToGame(playerInfo: NewPlayerInfoDto, gameId: string): Promise<Player> {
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
        game.selectedAvatars.add(player.avatarIndex);
        this.updateTurnOrder(game);
        this.games.set(gameId, game);

        this.socketEmitService.emitPlayerJoined(gameId, { player });
        this.socketEmitService.emitAvailableGamesUpdate();
        this.socketEmitService.emitUpdateGame({ game });
        this.socketEmitService.emitAvatarTaken(gameId, { avatarIndex: player.avatarIndex });

        return player;
    }

    async getAllGames(): Promise<GameInfoDto[]> {
        const availableGames = Array.from(this.games.values()).filter((game) => !game.isStarted);
        return DtoHelper.toDtos(GameInfoDto, availableGames);
    }

    async getGame(gameId: string): Promise<GameDto> {
        const game = await this.getFullGame(gameId);

        return DtoHelper.toDto(GameDto, game);
    }

    async getGameInfo(gameId: string): Promise<GameInfoDto> {
        const game = await this.getGame(gameId);

        return DtoHelper.toDto(GameInfoDto, game);
    }

    async getGamePreviewImage(gameId: string): Promise<string> {
        const game = await this.getFullGame(gameId);

        return game.previewImage;
    }

    @OnEvent(DomainEvents.PlayerSocketDisconnected, { async: true })
    async handlePlayerSocketDisconnected(payload: PlayerSocketDisconnectedPayload): Promise<void> {
        const playerInfo = this.playerService.getPlayerAndGameFromSocketId(payload.socketId);
        if (!playerInfo) {
            this.playerService.removePlayerSocket(payload.socketId);
            return;
        }

        const game = await this.getFullGame(playerInfo.gameId);

        const disconnectedPlayer = game.players.find((player) => player.id === playerInfo.playerId);
        const avatarIndex = disconnectedPlayer?.avatarIndex;

        game.players = game.players.filter((player) => player.id !== playerInfo.playerId);

        if (avatarIndex !== undefined) {
            game.selectedAvatars.delete(avatarIndex);
        }

        this.updateTurnOrder(game);
        this.games.set(playerInfo.gameId, game);

        this.socketEmitService.emitPlayerDisconnected(playerInfo.gameId, { playerId: playerInfo.playerId });

        this.playerService.removePlayerSocket(payload.socketId);
    }

    async updateGame(game: UpdateGameDto): Promise<void> {
        game = DtoHelper.toDto(UpdateGameDto, game);
        await DtoHelper.validateDto(game);

        const existingGame = await this.getFullGame(game.id);

        const updateEntries = Object.entries(game).filter(([, value]) => value !== undefined);
        const updatedGame = Object.assign({}, existingGame, Object.fromEntries(updateEntries));
        this.games.set(game.id, updatedGame);

        this.socketEmitService.emitAvailableGamesUpdate();
        this.socketEmitService.emitUpdateGame({ game: updatedGame });
    }

    @OnEvent(DomainEvents.PlayerKick, { async: true })
    async handlePlayerKick(payload: InternalPlayerKickPayload): Promise<void> {
        const game = await this.getFullGame(payload.gameId);

        const kickedPlayer = await this.playerService.kickPlayer(game.players, payload.requesterSocketId, payload.kickedPlayerId);

        game.players = game.players.filter((player) => player.id !== payload.kickedPlayerId);
        this.updateTurnOrder(game);
        this.games.set(payload.gameId, game);
        this.eventEmitter.emit(DomainEvents.AvatarReleased, { gameId: payload.gameId, avatarIndex: kickedPlayer.avatarIndex });

        this.socketEmitService.emitAvailableGamesUpdate();
        this.socketEmitService.emitUpdateGame({ game });
    }
}
