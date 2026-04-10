import { UNAUTHORIZED_REQUEST_MESSAGE } from '@app/constants/error.constants';
import { ON_EVENT_OPTIONS } from '@app/constants/event.constants';
import { GAME_MAP_NOT_FOUND_MESSAGE } from '@app/constants/game-map-errors.constants';
import {
    buildPlayerKickedLobbyMessage,
    CTF_GAME_REQUIRES_EVEN_PLAYERS_MESSAGE,
    GAME_CLOSED_MESSAGE,
    GAME_IS_FULL_MESSAGE,
    GAME_IS_STARTED_MESSAGE,
    GAME_MAP_PREVIEW_NOT_FOUND_MESSAGE,
    GAME_NOT_FOUND_MESSAGE,
    GAME_REQUIRES_MINIMUM_PLAYERS_MESSAGE,
    PLAYER_NOT_FOUND_IN_GAME_MESSAGE,
} from '@app/constants/game-store.errors.constants';
import { VIRTUAL_PLAYER_NO_AVAILABLE_AVATAR_MESSAGE } from '@app/constants/virtual-player.constants';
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
import { PlayerSocketInfo } from '@app/model/schema/player/player-socket-info.interface';
import { GameMapService } from '@app/services/game-map/game-map.service';
import { GameCtfService } from '@app/services/game/ctf/game-ctf.service';
import {
    applyPlayerDeparture,
    assignStartingPointToPlayer,
    closeGameForLastPlayer,
    createInitialGame,
    handleHostDisconnected,
    unregisterPlayerSockets,
    updateTurnOrder,
} from '@app/services/game/store/helpers/game-store-state.helper';
import { buildVirtualPlayerInfo } from '@app/services/game/store/helpers/virtual-player.helper';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { toDto, toDtos, validateDto } from '@app/utils/dto-utils';
import { emitAsyncWithErrorHandling } from '@app/utils/event-emitter.utils';
import { ErrorType } from '@common/enum/error-type.enum';
import { GameStyle } from '@common/enum/game-style.enum';
import { GameType } from '@common/enum/game-type.enum';
import { CreateGameResponse } from '@common/interface/create-game-response.interface';
import { Player } from '@common/interface/player.interface';
import { Injectable, Logger } from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { randomUUID } from 'crypto';

interface NonHostDisconnectedContext {
    socketId: string;
    gameId: string;
    playerId: string;
}

interface GameStateSnapshot {
    isStarted: boolean;
    playerCount: number;
}

@Injectable()
export class GameStoreService {
    private games: Map<string, FullGame> = new Map();
    private readonly logger = new Logger(GameStoreService.name);

    // eslint-disable-next-line max-params -- The service has many dependencies, and extracting some of them would not be relevant
    constructor(
        private readonly gameMapService: GameMapService,
        private readonly playerService: PlayerService,
        private readonly eventEmitter: EventEmitter2,
        private readonly socketEmitService: SocketEmitService,
        private readonly gameCtfService: GameCtfService,
    ) {}

    private generateGameId(): string {
        return randomUUID();
    }

    private emitInternalEvent<TPayload>(event: DomainEvents, payload: TPayload): void {
        emitAsyncWithErrorHandling(this.eventEmitter, this.logger, event, payload);
    }

    async getFullGame(gameId: string): Promise<FullGame> {
        const game = this.games.get(gameId);

        if (game) return game;

        return Promise.reject({ type: ErrorType.NotFound, message: GAME_NOT_FOUND_MESSAGE } as ErrorSchema);
    }

    updateGameState(gameId: string, game: FullGame, previousState?: GameStateSnapshot): void {
        const existingGame = this.games.get(gameId);
        const stateBeforeUpdate = previousState ?? this.createGameStateSnapshot(existingGame);
        this.games.set(gameId, game);

        this.socketEmitService.emitUpdateGame({ game });

        const hasGameStartedStateChanged = stateBeforeUpdate ? stateBeforeUpdate.isStarted !== game.isStarted : false;
        const hasPlayerCountChanged = stateBeforeUpdate ? stateBeforeUpdate.playerCount !== game.players.length : false;
        if (stateBeforeUpdate && !hasGameStartedStateChanged && !hasPlayerCountChanged) return;

        this.socketEmitService.emitAvailableGamesUpdate();
    }

    private createGameStateSnapshot(game?: FullGame): GameStateSnapshot | undefined {
        if (!game) return;

        return {
            isStarted: game.isStarted,
            playerCount: game.players.length,
        };
    }

    async createGame(host: NewPlayerInfoDto, gameMapId: string): Promise<CreateGameResponse> {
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
        const game = createInitialGame({
            gameId,
            gameMap,
            previewImage: previewImage.previewImage,
            player,
        });

        assignStartingPointToPlayer(game, player);

        this.updateGameState(gameId, game);

        return { gameId, player };
    }

    async deleteGame(gameId: string): Promise<void> {
        const game = this.games.get(gameId);
        if (!game) {
            return Promise.reject({ type: ErrorType.NotFound, message: GAME_NOT_FOUND_MESSAGE } as ErrorSchema);
        }

        this.socketEmitService.emitClosedGameRoomToLobby(gameId, { reason: GAME_CLOSED_MESSAGE });
        unregisterPlayerSockets(gameId, game.players, this.playerService);

        this.games.delete(gameId);
        this.socketEmitService.emitAvailableGamesUpdate();
        return Promise.resolve();
    }

    clearFinishedGame(gameId: string): void {
        const game = this.games.get(gameId);
        if (!game) {
            return;
        }

        unregisterPlayerSockets(gameId, game.players, this.playerService);
        this.games.delete(gameId);
        this.socketEmitService.emitAvailableGamesUpdate();
    }

    async addPlayerToGame(playerInfo: NewPlayerInfoDto, gameId: string): Promise<Player> {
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
        const previousState = this.createGameStateSnapshot(game);

        game.players.push(player);
        assignStartingPointToPlayer(game, player);
        game.selectedAvatars.add(player.avatarIndex);
        updateTurnOrder(game);
        this.updateGameState(gameId, game, previousState);

        this.socketEmitService.emitPlayerJoined(gameId, { player });
        this.socketEmitService.emitAvatarTaken(gameId, { avatarIndex: player.avatarIndex });

        return player;
    }

    async addVirtualPlayerToGame(gameId: string, style: GameStyle, requesterSocketId: string): Promise<Player> {
        const game = await this.getFullGame(gameId);
        const requesterSocketInfo = this.playerService.getPlayerAndGameFromSocketId(requesterSocketId);
        const requesterPlayerId = requesterSocketInfo?.gameId === gameId ? requesterSocketInfo.playerId : null;
        const requesterPlayer = game.players.find((player) => player.id === requesterPlayerId);

        if (!requesterPlayer?.isHost) {
            return Promise.reject({ type: ErrorType.Forbidden, message: UNAUTHORIZED_REQUEST_MESSAGE } as ErrorSchema);
        }

        const virtualPlayerInfo = buildVirtualPlayerInfo(game.players, game.selectedAvatars, style);
        if (!virtualPlayerInfo) {
            return Promise.reject({ type: ErrorType.Conflict, message: VIRTUAL_PLAYER_NO_AVAILABLE_AVATAR_MESSAGE } as ErrorSchema);
        }

        return this.addPlayerToGame(virtualPlayerInfo, gameId);
    }

    async removePlayerFromGame(gameId: string, playerId: string, requesterSocketId: string): Promise<void> {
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

        const removedPlayer = game.players.find((player) => player.id === playerId);

        await this.removePlayerFromGameState(gameId, playerId, game);

        if (removedPlayer) {
            this.emitInternalEvent(DomainEvents.AvatarReleased, {
                gameId,
                avatarIndex: removedPlayer.avatarIndex,
            });
        }

        this.playerService.unregisterPlayerSocket(gameId, playerId);
        this.socketEmitService.emitPlayerDisconnected(gameId);
    }

    async getAllGames(): Promise<GameInfoDto[]> {
        const availableGames = Array.from(this.games.values()).filter((game) => !game.isStarted);
        return toDtos(GameInfoDto, availableGames);
    }

    getAllFullGames(): FullGame[] {
        return Array.from(this.games.values());
    }

    async getGame(gameId: string): Promise<GameDto> {
        const game = await this.getFullGame(gameId);
        return toDto(GameDto, game);
    }

    async getGameInfo(gameId: string): Promise<GameInfoDto> {
        const game = await this.getGame(gameId);
        return toDto(GameInfoDto, game);
    }

    async getGamePreviewImage(gameId: string): Promise<string> {
        const game = await this.getFullGame(gameId);
        return game.previewImage;
    }

    @OnEvent(DomainEvents.PlayerSocketDisconnected, ON_EVENT_OPTIONS)
    async handlePlayerSocketDisconnected(payload: PlayerSocketDisconnectedPayload): Promise<void> {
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

        await this.handlePlayerDisconnected(payload.socketId, playerInfo, game);
    }

    private async handlePlayerDisconnected(socketId: string, playerInfo: PlayerSocketInfo, game: FullGame): Promise<void> {
        const disconnectedPlayer = game.players.find((player) => player.id === playerInfo.playerId);
        if (disconnectedPlayer?.isHost && !game.isStarted) {
            handleHostDisconnected(playerInfo.gameId, game.players, {
                games: this.games,
                playerService: this.playerService,
                socketEmitService: this.socketEmitService,
            });
        } else {
            await this.handleNonHostDisconnected({
                socketId,
                gameId: playerInfo.gameId,
                playerId: playerInfo.playerId,
            });
        }
        if (disconnectedPlayer && game.isStarted) {
            this.emitInternalEvent(DomainEvents.DisconnectMidFight, {
                playerId: disconnectedPlayer.id,
                gameId: game.id,
            });
        }
    }

    // AI Declaration: The state bugs related to a player leaving were partially fixed by AI
    private async handleNonHostDisconnected({ socketId, gameId, playerId }: NonHostDisconnectedContext): Promise<void> {
        const game = await this.getFullGame(gameId);
        const leavingPlayer = game.players.find((player) => player.id === playerId);
        const leavingPlayerTurnIndex = game.turnOrder.indexOf(playerId);
        const wasCurrentPlayer = leavingPlayerTurnIndex === game.currentPlayerIndex;
        if (leavingPlayer?.state.hasFlag && leavingPlayer.state.position) {
            this.gameCtfService.dropFlag(game, leavingPlayer.state.position, leavingPlayer.name, { cause: 'abandon' });
        }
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
        this.closeGameWhenOneActivePlayerRemains(gameId, game);
    }

    private closeGameWhenOneActivePlayerRemains(gameId: string, game: FullGame): void {
        if (!game.isStarted || game.turnOrder.length > 1) return;

        const activePlayers = game.players.filter((player) => !player.state.hasLeftGame);
        closeGameForLastPlayer(gameId, activePlayers, {
            games: this.games,
            playerService: this.playerService,
            socketEmitService: this.socketEmitService,
        });
    }

    private async removePlayerFromGameState(gameId: string, playerId: string, game?: FullGame): Promise<FullGame> {
        const gameToUpdate = game ?? (await this.getFullGame(gameId));
        const previousState = this.createGameStateSnapshot(gameToUpdate);

        const leavingPlayer = gameToUpdate.players.find((player) => player.id === playerId);
        if (!leavingPlayer) {
            return Promise.reject({ type: ErrorType.NotFound, message: PLAYER_NOT_FOUND_IN_GAME_MESSAGE } as ErrorSchema);
        }

        const { shouldDisableDebugMode } = applyPlayerDeparture(gameToUpdate, leavingPlayer);
        if (shouldDisableDebugMode) {
            this.socketEmitService.emitDebugInfo(gameId, { isDebugActive: false });
        }

        this.updateGameState(gameId, gameToUpdate, previousState);

        return gameToUpdate;
    }

    async updateGame(game: UpdateGameDto): Promise<void> {
        game = toDto(UpdateGameDto, game);
        await validateDto(game);

        const existingGame = await this.getFullGame(game.id);

        if (game.isStarted && existingGame.players.length < 2) {
            return Promise.reject({ type: ErrorType.Conflict, message: GAME_REQUIRES_MINIMUM_PLAYERS_MESSAGE } as ErrorSchema);
        }

        if (game.isStarted && existingGame.gameMap.gameType === GameType.Ctf && existingGame.players.length % 2 !== 0) {
            return Promise.reject({ type: ErrorType.Conflict, message: CTF_GAME_REQUIRES_EVEN_PLAYERS_MESSAGE } as ErrorSchema);
        }

        const updateEntries = Object.entries(game).filter(([, value]) => typeof value !== 'undefined');
        const updatedGame = Object.assign({}, existingGame, Object.fromEntries(updateEntries));
        this.updateGameState(game.id, updatedGame);
    }

    @OnEvent(DomainEvents.PlayerKick, ON_EVENT_OPTIONS)
    async handlePlayerKick(payload: InternalPlayerKickPayload): Promise<void> {
        const game = await this.getFullGame(payload.gameId);
        const kickedSocketId = this.playerService.getSocketIdFromPlayerId(payload.gameId, payload.kickedPlayerId) ?? undefined;
        const previousState = this.createGameStateSnapshot(game);

        const kickedPlayer = await this.playerService.kickPlayer(game.players, payload.requesterSocketId, payload.kickedPlayerId);

        game.players = game.players.filter((player) => player.id !== payload.kickedPlayerId);
        updateTurnOrder(game);
        this.updateGameState(game.id, game, previousState);
        this.emitInternalEvent(DomainEvents.AvatarReleased, {
            gameId: payload.gameId,
            avatarIndex: kickedPlayer.avatarIndex,
        });

        this.socketEmitService.emitLobbyNotification(
            payload.gameId,
            {
                message: buildPlayerKickedLobbyMessage(kickedPlayer.name),
            },
            kickedSocketId,
        );
    }
}
