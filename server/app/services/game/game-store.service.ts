import { Injectable } from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { GameMapService } from '@app/services/game-map/game-map.service';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { randomUUID } from 'crypto';
import { MAP_SIZES_INFOS } from '@common/constants';
import { ErrorType } from '@common/enum/error-type.enum';
import { GameInfoDto } from '@app/model/dto/game/game-info.dto';
import { GameDto } from '@app/model/dto/game/game.dto';
import { PlayerService } from '@app/services/player/player.service';
import { ErrorSchema } from '@app/model/schema/error.schema';
import { UpdateGameDto } from '@app/model/dto/game/update-game.dto';
import { FullGame } from '@app/model/schema/full-game.schema';
import { NewPlayerInfoDto } from '@app/model/dto/player/new-player-info.dto';
import { DtoHelper } from '@app/utils/dto-helper.util';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { MessageSentPayload } from '@app/model/schema/events/domain-event-payloads.interface';

@Injectable()
export class GameStoreService {
    static readonly gameNotFoundMessage = "Le jeu spécifié n'existe pas";
    static readonly gameMapPreviewNotFoundMessage = "La carte de jeu spécifiée n'existe pas ou n'a pas d'image de prévisualisation";
    static readonly gameIsFullMessage = 'Le jeu est complet et ne peut pas accueillir de nouveaux joueurs';
    static readonly gameIsStartedMessage = 'Le jeu a déjà commencé et ne peut pas accueillir de nouveaux joueurs';
    static readonly playerNotFoundFromSocketMessage = 'Impossible de trouver le joueur à partir du socket';
    static readonly playerNotFoundInGameMessage = 'Impossible de trouver le joueur dans le jeu';
    static readonly avatarAlreadySelectedMessage = "L'avatar {avatarIndex} est déjà sélectionné";
    static readonly avatarNotSelectedMessage = "L'avatar {avatarIndex} n'est pas sélectionné";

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
            selectedAvatars: new Set([player.avatarIndex]),
        };

        this.games.set(gameId, game);

        this.socketEmitService.emitAvailableGamesUpdate();

        return gameId;
    }

    async deleteGame(gameId: string): Promise<void> {
        const res = this.games.delete(gameId);

        if (res) {
            this.socketEmitService.emitAvailableGamesUpdate();
            return Promise.resolve();
        }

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
        game.selectedAvatars.add(player.avatarIndex);
        this.updateTurnOrder(game);
        this.games.set(gameId, game);

        this.socketEmitService.emitPlayerJoined(gameId, { player });
        this.socketEmitService.emitAvailableGamesUpdate();
        this.socketEmitService.emitUpdateGame({ game });
        this.socketEmitService.emitAvatarTaken(gameId, { avatarIndex: player.avatarIndex });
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

    @OnEvent(DomainEvents.PlayerJoinedLobbyRoom, { async: true })
    async handlePlayerJoinedLobbyRoom(payload: { gameId: string; socketId: string }): Promise<void> {
        const game = await this.getFullGame(payload.gameId);

        const avatarIndexes = Array.from(game.selectedAvatars);
        this.socketEmitService.emitTakenAvatars(payload.gameId, { takenAvatars: avatarIndexes });
    }

    @OnEvent(DomainEvents.PlayerSocketDisconnected, { async: true })
    async handlePlayerSocketDisconnected(payload: { socketId: string }): Promise<void> {
        const playerInfo = this.playerService.getPlayerAndGameFromSocketId(payload.socketId);
        if (!playerInfo) {
            this.playerService.removePlayerSocket(payload.socketId);
            return;
        }

        const game = await this.getFullGame(playerInfo.gameId);

        game.players = game.players.filter((player) => player.id !== playerInfo.playerId);
        game.selectedAvatars.delete(game.players.find((player) => player.id === playerInfo.playerId)?.avatarIndex || -1);
        this.updateTurnOrder(game);
        this.games.set(playerInfo.gameId, game);

        this.playerService.removePlayerSocket(payload.socketId);
    }

    @OnEvent(DomainEvents.MessageSent, { async: true })
    async handleMessageSent(data: MessageSentPayload): Promise<void> {
        const player = this.playerService.getPlayerAndGameFromSocketId(data.socketId);
        if (!player) {
            return Promise.reject({ type: ErrorType.Internal, message: GameStoreService.playerNotFoundFromSocketMessage } as ErrorSchema);
        }

        const game = await this.getFullGame(player.gameId);
        const playerInfo = game.players.find((p) => p.id === player.playerId);
        if (!playerInfo) {
            return Promise.reject({ type: ErrorType.Internal, message: GameStoreService.playerNotFoundInGameMessage } as ErrorSchema);
        }

        // TODO: Handle message sanitation and validation

        this.socketEmitService.emitReceivedMessage(data.gameId, {
            message: data.message,
            senderName: playerInfo.name,
            time: new Date().toISOString(),
        });
    }

    async getSelectedAvatars(gameId: string): Promise<number[]> {
        const game = await this.getFullGame(gameId);

        return Array.from(game.selectedAvatars);
    }

    @OnEvent(DomainEvents.AvatarTaken, { async: true })
    handleAvatarTaken(payload: { gameId: string; avatarIndex: number }): Promise<void> {
        return this.addSelectedAvatar(payload.gameId, payload.avatarIndex);
    }

    async addSelectedAvatar(gameId: string, avatarIndex: number): Promise<void> {
        const game = await this.getFullGame(gameId);

        if (game.selectedAvatars.has(avatarIndex)) {
            return Promise.reject({
                type: ErrorType.Conflict,
                message: GameStoreService.avatarAlreadySelectedMessage.replace('{avatarIndex}', String(avatarIndex)),
            } as ErrorSchema);
        }

        game.selectedAvatars.add(avatarIndex);
        this.games.set(gameId, game);

        this.eventEmitter.emit(DomainEvents.AvatarTaken, { gameId, avatarIndex });
    }

    @OnEvent(DomainEvents.AvatarReleased, { async: true })
    handleAvatarReleased(payload: { gameId: string; avatarIndex: number }): Promise<void> {
        return this.removeSelectedAvatar(payload.gameId, payload.avatarIndex);
    }

    async removeSelectedAvatar(gameId: string, avatarIndex: number): Promise<void> {
        const game = await this.getFullGame(gameId);

        if (!game.selectedAvatars.has(avatarIndex)) {
            return Promise.reject({
                type: ErrorType.Conflict,
                message: GameStoreService.avatarNotSelectedMessage.replace('{avatarIndex}', String(avatarIndex)),
            } as ErrorSchema);
        }

        game.selectedAvatars.delete(avatarIndex);
        this.games.set(gameId, game);

        this.socketEmitService.emitAvatarReleased(gameId, { avatarIndex });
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
    async handlePlayerKick(payload: { gameId: string; kickedPlayerId: string; requesterSocketId: string }): Promise<void> {
        const game = await this.getFullGame(payload.gameId);

        const kickedPlayer = await this.playerService.kickPlayer(game.players, payload.requesterSocketId, payload.kickedPlayerId);

        game.players = game.players.filter((player) => player.id !== payload.kickedPlayerId);
        this.updateTurnOrder(game);
        this.games.set(payload.gameId, game);
        this.removeSelectedAvatar(payload.gameId, kickedPlayer.avatarIndex);

        this.socketEmitService.emitAvailableGamesUpdate();
        this.socketEmitService.emitUpdateGame({ game });
    }
}
