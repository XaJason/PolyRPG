import { GAME_CLOSED_MESSAGE, LAST_PLAYER_STANDING_MESSAGE } from '@app/constants/game-store.errors.constants';
import { FullGame } from '@app/game/interfaces/full-game.interface';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { shuffleArray } from '@app/utils/array.utils';
import { getStartingPositions } from '@app/utils/game/game-movement.utils';
import { ensureRuntimeStatsInitialized } from '@app/utils/game/game-stats-tracker.utils';
import { MAP_SIZES_INFOS } from '@common/common.constants';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap } from '@common/interface/game-map.interface';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { Player } from '@common/interface/player.interface';

interface InitialGameContext {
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

interface PlayerDepartureResult {
    shouldDisableDebugMode: boolean;
}

export function hasGameAlreadyEnded(game: FullGame): boolean {
    return !!game.endedAtMs || game.stats.durationInSeconds > 0 || (!!game.startedAtMs && !game.isStarted);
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

    const startingPoint = leavingPlayer.state.startingPoint;
    if (!startingPoint) return;

    const tiles = gameToUpdate.gameMap.tiles;
    const tile = tiles[startingPoint.x]?.[startingPoint.y];
    if (!tile?.object || tile.object.type !== MapObjectType.StartPoint) return;

    tile.object = undefined;
}

export function applyPlayerDeparture(game: FullGame, leavingPlayer: Player): PlayerDepartureResult {
    const shouldDisableDebugMode = leavingPlayer.isHost && game.debugMode;
    if (shouldDisableDebugMode) {
        game.debugMode = false;
    }

    if (hasGameAlreadyEnded(game)) {
        // Keep final-stats roster untouched for post-game disconnects.
        return { shouldDisableDebugMode };
    }

    if (game.isStarted) {
        handleInGamePlayerLeaving(game, leavingPlayer);
    } else {
        game.players = game.players.filter((player) => player.id !== leavingPlayer.id);
        updateTurnOrder(game);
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

    const shuffledPositions = shuffleArray(availablePositions);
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
