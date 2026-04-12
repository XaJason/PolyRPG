import { InternalGiveUpPayload } from '@app/common/interfaces/events/domain-event-payloads.interface';
import { PlayerSocketInfo } from '@app/common/interfaces/player-socket-info.interface';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { FullGame } from '@app/game/interfaces/full-game.interface';
import { GameCtfService } from '@app/services/game/ctf/game-ctf.service';
import { closeGameForLastPlayer, handleHostDisconnected } from '@app/services/game/store/helpers/game-store-state.helper';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';

interface GameStoreDisconnectionContext {
    socketId: string;
    playerInfo: PlayerSocketInfo;
    game: FullGame;
    games: Map<string, FullGame>;
    playerService: PlayerService;
    socketEmitService: SocketEmitService;
    gameCtfService: GameCtfService;
    emitInternalEvent: <TPayload>(event: DomainEvents, payload: TPayload) => void;
    getFullGame: (gameId: string) => Promise<FullGame>;
    removePlayerFromGameState: (gameId: string, playerId: string, game?: FullGame) => Promise<FullGame>;
}

interface NonHostDisconnectionContext {
    socketId: string;
    gameId: string;
    playerId: string;
    getFullGame: (gameId: string) => Promise<FullGame>;
    removePlayerFromGameState: (gameId: string, playerId: string, game?: FullGame) => Promise<FullGame>;
    playerService: PlayerService;
    gameCtfService: GameCtfService;
    emitInternalEvent: <TPayload>(event: DomainEvents, payload: TPayload) => void;
    socketEmitService: SocketEmitService;
    games: Map<string, FullGame>;
}

interface LastPlayerCloseContext {
    gameId: string;
    game: FullGame;
    games: Map<string, FullGame>;
    playerService: PlayerService;
    socketEmitService: SocketEmitService;
}

function hasGameAlreadyEnded(game: FullGame): boolean {
    return !!game.endedAtMs || game.stats.durationInSeconds > 0 || (!!game.startedAtMs && !game.isStarted);
}

export async function handlePlayerDisconnectedContext(context: GameStoreDisconnectionContext): Promise<void> {
    const disconnectedPlayer = context.game.players.find((player) => player.id === context.playerInfo.playerId);
    const gameAlreadyEnded = hasGameAlreadyEnded(context.game);

    if (disconnectedPlayer?.isHost && !context.game.isStarted && !gameAlreadyEnded) {
        handleHostDisconnected(context.playerInfo.gameId, context.game.players, {
            games: context.games,
            playerService: context.playerService,
            socketEmitService: context.socketEmitService,
        });
    } else {
        await handleNonHostDisconnectedContext({
            socketId: context.socketId,
            gameId: context.playerInfo.gameId,
            playerId: context.playerInfo.playerId,
            getFullGame: context.getFullGame,
            removePlayerFromGameState: context.removePlayerFromGameState,
            playerService: context.playerService,
            gameCtfService: context.gameCtfService,
            emitInternalEvent: context.emitInternalEvent,
            socketEmitService: context.socketEmitService,
            games: context.games,
        });
    }

    if (disconnectedPlayer && context.game.isStarted) {
        context.emitInternalEvent(DomainEvents.DisconnectMidFight, {
            playerId: disconnectedPlayer.id,
            gameId: context.game.id,
        });
    }
}

async function handleNonHostDisconnectedContext(context: NonHostDisconnectionContext): Promise<void> {
    const game = await context.getFullGame(context.gameId);
    const leavingPlayer = game.players.find((player) => player.id === context.playerId);
    const leavingPlayerTurnIndex = game.turnOrder.indexOf(context.playerId);
    const wasCurrentPlayer = leavingPlayerTurnIndex === game.currentPlayerIndex;

    if (leavingPlayer?.state.hasFlag && leavingPlayer.state.position) {
        context.gameCtfService.dropFlag(game, leavingPlayer.state.position, leavingPlayer.name, { cause: 'abandon' });
    }

    await context.removePlayerFromGameState(context.gameId, context.playerId, game);

    emitLeaveEvents(context, leavingPlayer, wasCurrentPlayer);

    context.playerService.removePlayerSocket(context.socketId);
    closeGameWhenOneActivePlayerRemains({
        gameId: context.gameId,
        game,
        games: context.games,
        playerService: context.playerService,
        socketEmitService: context.socketEmitService,
    });
}

function emitLeaveEvents(
    context: NonHostDisconnectionContext,
    leavingPlayer: FullGame['players'][number] | undefined,
    wasCurrentPlayer: boolean,
): void {
    if (!leavingPlayer) {
        return;
    }

    context.emitInternalEvent(DomainEvents.AvatarReleased, {
        gameId: context.gameId,
        avatarIndex: leavingPlayer.avatarIndex,
    });

    const giveUpPayload: InternalGiveUpPayload = {
        gameId: context.gameId,
        playerId: context.playerId,
        alreadyRemoved: true,
        wasCurrentPlayer,
    };
    context.emitInternalEvent(DomainEvents.GiveUp, giveUpPayload);
}

function closeGameWhenOneActivePlayerRemains(context: LastPlayerCloseContext): void {
    if (!context.game.isStarted || context.game.turnOrder.length > 1 || hasGameAlreadyEnded(context.game)) {
        return;
    }

    const activePlayers = context.game.players.filter((player) => !player.state.hasLeftGame);
    closeGameForLastPlayer(context.gameId, activePlayers, {
        games: context.games,
        playerService: context.playerService,
        socketEmitService: context.socketEmitService,
    });
}
