import { GAME_CLOSED_MESSAGE, LAST_PLAYER_STANDING_MESSAGE } from '@app/constants/game-store.errors.constants';
import { FullGame } from '@app/model/schema/full-game.interface';
import { getStartingPositions } from '@app/services/game/shared/game-movement.utils';
import { ensureRuntimeStatsInitialized } from '@app/services/game/stats/game-stats-tracker.utils';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { MAP_SIZES_INFOS, RANDOMIZING_FACTOR } from '@common/constants';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap } from '@common/interface/game-map.interface';
import { Player } from '@common/interface/player.interface';

export interface InitialGameContext {
    gameId: string;
    gameMap: GameMap;
    previewImage: string;
    player: Player;
}

interface StoreRuntimeDependencies {
    games: Map<string, FullGame>;
    playerService: PlayerService;
    socketEmitService: SocketEmitService;
}

export interface PlayerDepartureResult {
    shouldDisableDebugMode: boolean;
}

export function createInitialGame({ gameId, gameMap, previewImage, player }: InitialGameContext): FullGame {
    const gameSizeInfo = MAP_SIZES_INFOS[gameMap.mapSize as keyof typeof MAP_SIZES_INFOS];
    const game: FullGame = {
        id: gameId,
        isStarted: false,
        players: [player],
        maxPlayers: gameSizeInfo.maxPlayers,
        minPlayers: gameSizeInfo.minPlayers,
        gameMap,
        debugMode: false,
        currentPlayerIndex: 0,
        turnOrder: [],
        pendingFlagTransfer: null,
        stats: {
            durationInSeconds: 0,
            usedSanctuariesPercentage: 0,
            usedDoorsPercentage: 0,
            flagHoldersCount: 0,
            globalVisitedTilesPercentage: 0,
        },
        previewImage,
        selectedAvatars: new Set([player.avatarIndex]),
    };

    ensureRuntimeStatsInitialized(game);
    return game;
}

export function unregisterPlayerSockets(gameId: string, players: Player[], playerService: PlayerService): void {
    for (const player of players) {
        playerService.unregisterPlayerSocket(gameId, player.id);
    }
}

export function updateTurnOrder(game: FullGame): void {
    if (game.players.length <= 1) {
        game.turnOrder = [];
        return;
    }

    const sortedPlayers = [...game.players].sort((left: Player, right: Player) => {
        const randomOrder = Math.random() < 1 / 2 ? -1 : 1;
        const hasSameSpeed = left.specs.speed === right.specs.speed;
        return hasSameSpeed ? randomOrder : right.specs.speed - left.specs.speed;
    });

    game.turnOrder = sortedPlayers.map((player) => player.id);
}

export function handleInGamePlayerLeaving(gameToUpdate: FullGame, leavingPlayer: Player): void {
    const leavingPlayerTurnIndex = gameToUpdate.turnOrder.indexOf(leavingPlayer.id);
    gameToUpdate.turnOrder = gameToUpdate.turnOrder.filter((id) => id !== leavingPlayer.id);
    leavingPlayer.state.hasLeftGame = true;
    leavingPlayer.state.position = undefined;
    leavingPlayer.state.startingPoint = undefined;

    if (gameToUpdate.players.length === 0) {
        gameToUpdate.currentPlayerIndex = 0;
        return;
    }

    if (leavingPlayerTurnIndex === gameToUpdate.currentPlayerIndex) {
        gameToUpdate.currentPlayerIndex = (leavingPlayerTurnIndex - 1 + gameToUpdate.turnOrder.length) % gameToUpdate.turnOrder.length;
        return;
    }

    if (leavingPlayerTurnIndex === -1) return;
    if (leavingPlayerTurnIndex >= gameToUpdate.currentPlayerIndex) return;

    gameToUpdate.currentPlayerIndex--;
}

export function applyPlayerDeparture(game: FullGame, leavingPlayer: Player): PlayerDepartureResult {
    if (game.isStarted) {
        handleInGamePlayerLeaving(game, leavingPlayer);
    } else {
        game.players = game.players.filter((player) => player.id !== leavingPlayer.id);
        updateTurnOrder(game);
    }

    game.selectedAvatars.delete(leavingPlayer.avatarIndex);

    const shouldDisableDebugMode = leavingPlayer.isHost && game.debugMode;
    if (shouldDisableDebugMode) {
        game.debugMode = false;
    }

    return { shouldDisableDebugMode };
}

export function assignStartingPointToPlayer(game: FullGame, player: Player): void {
    if (player.state.startingPoint) return;

    const startingPositions = getStartingPositions(game.gameMap);
    const takenKeys = new Set(
        game.players
            .map((currentPlayer) => currentPlayer.state.startingPoint)
            .filter((point): point is NonNullable<Player['state']['startingPoint']> => !!point)
            .map((point) => `${point.x},${point.y}`),
    );

    const availablePositions = startingPositions.filter((point: Coordinate) => !takenKeys.has(`${point.x},${point.y}`));
    if (availablePositions.length === 0) return;

    const shuffledPositions = [...availablePositions].sort(() => Math.random() - RANDOMIZING_FACTOR);
    player.state.startingPoint = shuffledPositions[0];
}

export function closeGameForLastPlayer(gameId: string, remainingPlayers: Player[], dependencies: StoreRuntimeDependencies): void {
    const { games, playerService, socketEmitService } = dependencies;
    const lastPlayer = remainingPlayers[0];
    if (lastPlayer) {
        const lastSocketId = playerService.getSocketIdFromPlayerId(gameId, lastPlayer.id);
        if (lastSocketId) {
            socketEmitService.emitClosedGameRoom(lastSocketId, gameId, { reason: LAST_PLAYER_STANDING_MESSAGE });
        }
        playerService.unregisterPlayerSocket(gameId, lastPlayer.id);
    }

    games.delete(gameId);
    socketEmitService.emitAvailableGamesUpdate();
}

export function handleHostDisconnected(gameId: string, players: Player[], dependencies: StoreRuntimeDependencies): void {
    const { games, playerService, socketEmitService } = dependencies;
    socketEmitService.emitClosedGameRoomToLobby(gameId, { reason: GAME_CLOSED_MESSAGE });
    unregisterPlayerSockets(gameId, players, playerService);
    games.delete(gameId);
    socketEmitService.emitAvailableGamesUpdate();
}
