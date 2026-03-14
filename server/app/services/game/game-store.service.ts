import { ON_EVENT_OPTIONS } from '@app/constants/event.constants';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { GameInfoDto } from '@app/model/dto/game/game-info.dto';
import { GameDto } from '@app/model/dto/game/game.dto';
import { UpdateGameDto } from '@app/model/dto/game/update-game.dto';
import { NewPlayerInfoDto } from '@app/model/dto/player/new-player-info.dto';
import { ErrorSchema } from '@app/model/schema/error.interface';
import {
    InternalGiveUpPayload,
    InternalPlayerKickPayload,
    PlayerSocketDisconnectedPayload,
} from '@app/model/schema/events/domain-event-payloads.interface';
import { FullGame } from '@app/model/schema/full-game.interface';
import { GAME_MAP_NOT_FOUND_MESSAGE } from '@app/services/game-map/game-map-errors.constants';
import { GameMapService } from '@app/services/game-map/game-map.service';
import {
    buildPlayerKickedLobbyMessage,
    GAME_CLOSED_MESSAGE,
    GAME_IS_FULL_MESSAGE,
    GAME_IS_STARTED_MESSAGE,
    GAME_MAP_PREVIEW_NOT_FOUND_MESSAGE,
    GAME_NOT_FOUND_MESSAGE,
    GAME_REQUIRES_MINIMUM_PLAYERS_MESSAGE,
    LAST_PLAYER_STANDING_MESSAGE,
    PLAYER_NOT_FOUND_IN_GAME_MESSAGE,
} from '@app/services/game/game-store.errors.constants';
import { UNAUTHORIZED_REQUEST_MESSAGE } from '@app/services/player/player-errors.constants';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { toDto, toDtos, validateDto } from '@app/utils/dto-utils';
import { emitAsyncWithErrorHandling } from '@app/utils/event-emitter.utils';
import { getStartingPositions } from '@app/utils/location-helper.util';
import { MAP_SIZES_INFOS, RANDOMIZING_FACTOR } from '@common/constants';
import { ErrorType } from '@common/enum/error-type.enum';
import { CreateGameResponse } from '@common/interface/create-game-response.interface';
import { GameMap } from '@common/interface/game-map.interface';
import { Player } from '@common/interface/player.interface';
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { randomUUID } from 'crypto';

// TODO: REFACTOR THIS INTO SEPARATE SERVICES!
/* eslint-disable max-lines */

interface NonHostDisconnectedContext {
    socketId: string;
    gameId: string;
    playerId: string;
}
interface InitialGameContext {
    gameId: string;
    gameMap: GameMap;
    previewImage: string;
    player: Player;
    maxPlayers: number;
    minPlayers: number;
}

@Injectable()
export class GameStoreService {
    private games: Map<string, FullGame> = new Map();
    private readonly logger = new Logger(GameStoreService.name);

    public constructor(
        private readonly gameMapService: GameMapService,
        private readonly playerService: PlayerService,
        private readonly eventEmitter: EventEmitter2,
        private readonly socketEmitService: SocketEmitService,
    ) {}

    private generateGameId(): string {
        return randomUUID();
    }

    private emitInternalEvent<TPayload>(event: DomainEvents, payload: TPayload): void {
        emitAsyncWithErrorHandling(this.eventEmitter, this.logger, event, payload);
    }

    public async getFullGame(gameId: string): Promise<FullGame> {
        const game = this.games.get(gameId);
        if (!game) {
            return Promise.reject({ type: ErrorType.NotFound, message: GAME_NOT_FOUND_MESSAGE } as ErrorSchema);
        }

        return game;
    }

    public updateGameState(gameId: string, game: FullGame): void {
        this.games.set(gameId, game);
        this.socketEmitService.emitUpdateGame({ game });
        this.socketEmitService.emitAvailableGamesUpdate();
    }

    private emitAvailableGamesAndState(game: FullGame): void {
        this.socketEmitService.emitAvailableGamesUpdate();
        this.socketEmitService.emitUpdateGame({ game });
    }

    private unregisterPlayerSockets(gameId: string, players: FullGame['players']): void {
        for (const player of players) {
            this.playerService.unregisterPlayerSocket(gameId, player.id);
        }
    }

    private updateTurnOrder(game: FullGame): void {
        if (game.players.length <= 1) {
            game.turnOrder = [];
            return;
        }

        const sortedPlayers = [...game.players].sort((left: Player, right: Player) => {
            if (left.stats.speed === right.stats.speed) {
                return Math.random() < 1 / 2 ? -1 : 1;
            }
            return right.stats.speed - left.stats.speed;
        });
        game.turnOrder = sortedPlayers.map((player) => player.id);
    }

    public async createGame(host: NewPlayerInfoDto, gameMapId: string): Promise<CreateGameResponse> {
        const gameId = this.generateGameId();
        const [gameMap, previewImage] = await Promise.all([
            this.gameMapService.getGameMap(gameMapId),
            this.gameMapService.getGameMapPreviewImage(gameMapId),
        ]);

        if (!gameMap) {
            return Promise.reject({ type: ErrorType.NotFound, message: GAME_MAP_NOT_FOUND_MESSAGE } as ErrorSchema);
        }

        if (!previewImage) {
            return Promise.reject({ type: ErrorType.NotFound, message: GAME_MAP_PREVIEW_NOT_FOUND_MESSAGE } as ErrorSchema);
        }

        const player = await this.playerService.createPlayer(host, true);
        const gameSizeInfo = MAP_SIZES_INFOS[gameMap.mapSize as keyof typeof MAP_SIZES_INFOS];
        const game = this.createInitialGame({
            gameId,
            gameMap,
            previewImage: previewImage.previewImage,
            player,
            maxPlayers: gameSizeInfo.maxPlayers,
            minPlayers: gameSizeInfo.minPlayers,
        });

        this.assignStartingPointToPlayer(game, player);

        this.games.set(gameId, game);

        this.socketEmitService.emitAvailableGamesUpdate();

        return { gameId, player };
    }

    private createInitialGame({ gameId, gameMap, previewImage, player, maxPlayers, minPlayers }: InitialGameContext): FullGame {
        return {
            id: gameId,
            isStarted: false,
            players: [player],
            maxPlayers,
            minPlayers,
            gameMap,
            debugMode: false,
            currentPlayerIndex: 0,
            turnOrder: [],
            previewImage,
            selectedAvatars: new Set([player.avatarIndex]),
        };
    }

    public async deleteGame(gameId: string): Promise<void> {
        const game = this.games.get(gameId);
        if (!game) {
            return Promise.reject({ type: ErrorType.NotFound, message: GAME_NOT_FOUND_MESSAGE } as ErrorSchema);
        }

        this.socketEmitService.emitClosedGameRoomToLobby(gameId, { reason: GAME_CLOSED_MESSAGE });
        this.unregisterPlayerSockets(gameId, game.players);

        this.games.delete(gameId);
        this.socketEmitService.emitAvailableGamesUpdate();
        return Promise.resolve();
    }

    public async addPlayerToGame(playerInfo: NewPlayerInfoDto, gameId: string): Promise<Player> {
        const game = await this.getFullGame(gameId);

        if (game.isStarted) {
            return Promise.reject({ type: ErrorType.Conflict, message: GAME_IS_STARTED_MESSAGE } as ErrorSchema);
        }

        if (game.players.length >= game.maxPlayers) {
            return Promise.reject({ type: ErrorType.Conflict, message: GAME_IS_FULL_MESSAGE } as ErrorSchema);
        }

        const player = await this.playerService.createPlayer(playerInfo, false);

        const error = await this.playerService.canInsertPlayer(player, game.players);
        if (error) {
            return Promise.reject(error);
        }

        player.name = this.playerService.resolveUniqueName(player.name, game.players);

        game.players.push(player);
        this.assignStartingPointToPlayer(game, player);
        game.selectedAvatars.add(player.avatarIndex);
        this.updateTurnOrder(game);
        this.games.set(gameId, game);

        this.socketEmitService.emitPlayerJoined(gameId, { player });
        this.emitAvailableGamesAndState(game);
        this.socketEmitService.emitAvatarTaken(gameId, { avatarIndex: player.avatarIndex });

        return player;
    }

    public async removePlayerFromGame(gameId: string, playerId: string, requesterSocketId: string): Promise<void> {
        const requester = this.playerService.getPlayerAndGameFromSocketId(requesterSocketId);
        if (!requester || requester.gameId !== gameId) {
            return Promise.reject({ type: ErrorType.Forbidden, message: UNAUTHORIZED_REQUEST_MESSAGE } as ErrorSchema);
        }

        const game = await this.getFullGame(gameId);
        const requesterPlayer = game.players.find((player) => player.id === requester.playerId);

        const canRemoveTargetPlayer = requester.playerId === playerId || requesterPlayer?.isHost;
        if (!canRemoveTargetPlayer) {
            return Promise.reject({ type: ErrorType.Forbidden, message: UNAUTHORIZED_REQUEST_MESSAGE } as ErrorSchema);
        }

        await this.removePlayerFromGameState(gameId, playerId, game);

        this.playerService.unregisterPlayerSocket(gameId, playerId);
        this.socketEmitService.emitPlayerDisconnected(gameId);
        this.emitAvailableGamesAndState(game);
    }

    public async getAllGames(): Promise<GameInfoDto[]> {
        const availableGames = Array.from(this.games.values()).filter((game) => !game.isStarted);
        return toDtos(GameInfoDto, availableGames);
    }

    public async getGame(gameId: string): Promise<GameDto> {
        const game = await this.getFullGame(gameId);

        return toDto(GameDto, game);
    }

    public async getGameInfo(gameId: string): Promise<GameInfoDto> {
        const game = await this.getGame(gameId);

        return toDto(GameInfoDto, game);
    }

    public async getGamePreviewImage(gameId: string): Promise<string> {
        const game = await this.getFullGame(gameId);

        return game.previewImage;
    }

    @OnEvent(DomainEvents.PlayerSocketDisconnected, ON_EVENT_OPTIONS)
    public async handlePlayerSocketDisconnected(payload: PlayerSocketDisconnectedPayload): Promise<void> {
        const playerInfo = this.playerService.getPlayerAndGameFromSocketId(payload.socketId);
        if (!playerInfo) {
            this.playerService.removePlayerSocket(payload.socketId);
            return;
        }

        let game: FullGame;
        try {
            game = await this.getFullGame(playerInfo.gameId);
        } catch {
            this.playerService.removePlayerSocket(payload.socketId);
            return;
        }
        const disconnectedPlayer = game.players.find((player) => player.id === playerInfo.playerId);

        if (disconnectedPlayer?.isHost && !game.isStarted) {
            this.handleHostDisconnected(playerInfo.gameId, playerInfo.playerId, game.players);
        } else {
            await this.handleNonHostDisconnected({
                socketId: payload.socketId,
                gameId: playerInfo.gameId,
                playerId: playerInfo.playerId,
            });
        }
    }

    private handleHostDisconnected(gameId: string, hostId: string, players: FullGame['players']): void {
        this.socketEmitService.emitClosedGameRoomToLobby(gameId, { reason: GAME_CLOSED_MESSAGE });
        this.unregisterPlayerSockets(gameId, players);
        this.games.delete(gameId);
        this.socketEmitService.emitAvailableGamesUpdate();
    }

    // AI Declaration: The state bugs related to a player leaving were partially fixed by AI
    private async handleNonHostDisconnected({ socketId, gameId, playerId }: NonHostDisconnectedContext): Promise<void> {
        const game = await this.getFullGame(gameId);
        const leavingPlayer = game.players.find((player) => player.id === playerId);
        const leavingPlayerTurnIndex = game.turnOrder.indexOf(playerId);
        const wasCurrentPlayer = leavingPlayerTurnIndex === game.currentPlayerIndex;

        await this.removePlayerFromGameState(gameId, playerId, game);

        if (leavingPlayer) {
            this.emitInternalEvent(DomainEvents.AvatarReleased, {
                gameId,
                avatarIndex: leavingPlayer.avatarIndex,
            });
            this.emitInternalEvent(DomainEvents.GiveUp, {
                gameId,
                playerId,
                alreadyRemoved: true,
                wasCurrentPlayer,
            } as InternalGiveUpPayload);
        }

        this.playerService.removePlayerSocket(socketId);

        if (game.isStarted && game.turnOrder.length <= 1) {
            const activePlayers = game.players.filter((player) => !player.state.hasLeftGame);
            this.closeGameForLastPlayer(gameId, activePlayers);
            return;
        }

        this.emitAvailableGamesAndState(game);
    }

    private closeGameForLastPlayer(gameId: string, remainingPlayers: FullGame['players']): void {
        const lastPlayer = remainingPlayers[0];
        if (lastPlayer) {
            const lastSocketId = this.playerService.getSocketIdFromPlayerId(gameId, lastPlayer.id);
            if (lastSocketId) {
                this.socketEmitService.emitClosedGameRoom(lastSocketId, gameId, { reason: LAST_PLAYER_STANDING_MESSAGE });
            }
            this.playerService.unregisterPlayerSocket(gameId, lastPlayer.id);
        }
        this.games.delete(gameId);
        this.socketEmitService.emitAvailableGamesUpdate();
    }

    private async removePlayerFromGameState(gameId: string, playerId: string, game?: FullGame): Promise<FullGame> {
        const gameToUpdate = game ?? (await this.getFullGame(gameId));
        if (!gameToUpdate) {
            return Promise.reject({ type: ErrorType.NotFound, message: GAME_NOT_FOUND_MESSAGE } as ErrorSchema);
        }

        const leavingPlayer = gameToUpdate.players.find((player) => player.id === playerId);
        if (!leavingPlayer) {
            return Promise.reject({ type: ErrorType.NotFound, message: PLAYER_NOT_FOUND_IN_GAME_MESSAGE } as ErrorSchema);
        }

        if (gameToUpdate.isStarted) {
            this.handleInGamePlayerLeaving(gameToUpdate, leavingPlayer);
        } else {
            gameToUpdate.players = gameToUpdate.players.filter((player) => player.id !== playerId);
            this.updateTurnOrder(gameToUpdate);
        }

        gameToUpdate.selectedAvatars.delete(leavingPlayer.avatarIndex);

        if (leavingPlayer.isHost && gameToUpdate.debugMode) {
            gameToUpdate.debugMode = false;
            this.socketEmitService.emitDebugInfo(gameId, { isDebugActive: false });
        }

        this.games.set(gameId, gameToUpdate);

        return gameToUpdate;
    }

    // AI Declaration: The state bugs related to a player leaving were partially fixed by AI
    private handleInGamePlayerLeaving(gameToUpdate: FullGame, leavingPlayer: Player): void {
        const leavingPlayerTurnIndex = gameToUpdate.turnOrder.indexOf(leavingPlayer.id);
        gameToUpdate.turnOrder = gameToUpdate.turnOrder.filter((id) => id !== leavingPlayer.id);
        leavingPlayer.state.hasLeftGame = true;

        if (gameToUpdate.turnOrder.length > 0) {
            if (leavingPlayerTurnIndex === gameToUpdate.currentPlayerIndex) {
                gameToUpdate.currentPlayerIndex = (leavingPlayerTurnIndex - 1 + gameToUpdate.turnOrder.length) % gameToUpdate.turnOrder.length;
            } else if (leavingPlayerTurnIndex !== -1 && leavingPlayerTurnIndex < gameToUpdate.currentPlayerIndex) {
                gameToUpdate.currentPlayerIndex--;
            }
        } else {
            gameToUpdate.currentPlayerIndex = 0;
        }
    }

    private assignStartingPointToPlayer(game: FullGame, player: Player): void {
        if (player.state.startingPoint) return;

        const startingPositions = getStartingPositions(game.gameMap);
        const takenKeys = new Set(
            game.players
                .map((p) => p.state.startingPoint)
                .filter((point): point is NonNullable<Player['state']['startingPoint']> => !!point)
                .map((point) => `${point.x},${point.y}`),
        );

        const availablePositions = startingPositions.filter((point) => !takenKeys.has(`${point.x},${point.y}`));
        if (availablePositions.length === 0) return;

        const shuffledPositions = [...availablePositions].sort(() => Math.random() - RANDOMIZING_FACTOR);
        player.state.startingPoint = shuffledPositions[0];
    }

    public async updateGame(game: UpdateGameDto): Promise<void> {
        game = toDto(UpdateGameDto, game);
        await validateDto(game);

        const existingGame = await this.getFullGame(game.id);

        if (game.isStarted === true && existingGame.players.length < 2) {
            return Promise.reject({ type: ErrorType.Conflict, message: GAME_REQUIRES_MINIMUM_PLAYERS_MESSAGE } as ErrorSchema);
        }

        const updateEntries = Object.entries(game).filter(([, value]) => typeof value !== 'undefined');
        const updatedGame = Object.assign({}, existingGame, Object.fromEntries(updateEntries));
        this.games.set(game.id, updatedGame);

        this.emitAvailableGamesAndState(updatedGame);
    }

    @OnEvent(DomainEvents.PlayerKick, ON_EVENT_OPTIONS)
    public async handlePlayerKick(payload: InternalPlayerKickPayload): Promise<void> {
        const game = await this.getFullGame(payload.gameId);
        const kickedSocketId = this.playerService.getSocketIdFromPlayerId(payload.gameId, payload.kickedPlayerId) ?? undefined;

        const kickedPlayer = await this.playerService.kickPlayer(game.players, payload.requesterSocketId, payload.kickedPlayerId);

        game.players = game.players.filter((player) => player.id !== payload.kickedPlayerId);
        this.updateTurnOrder(game);
        this.games.set(payload.gameId, game);
        this.emitInternalEvent(DomainEvents.AvatarReleased, {
            gameId: payload.gameId,
            avatarIndex: kickedPlayer.avatarIndex,
        });

        this.emitAvailableGamesAndState(game);
        this.socketEmitService.emitLobbyNotification(
            payload.gameId,
            {
                message: buildPlayerKickedLobbyMessage(kickedPlayer.name),
            },
            kickedSocketId,
        );
    }
}
