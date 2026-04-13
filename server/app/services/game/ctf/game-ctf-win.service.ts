import { buildCtfFlagReturnWinLogMessage } from '@app/constants/game-ctf.constants';
import { CTF_TEAM_ELIMINATED_CANCELLED_MESSAGE } from '@app/constants/game-store.errors.constants';
import { FullGame } from '@app/game/interfaces/full-game.interface';
import { GameJoinService } from '@app/services/game/join/game-join.service';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { WinnerService } from '@app/services/game/winner/winner.service';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { TurnLifecycleService } from '@app/services/turn/turn-life-cycle/turn-life-cycle.service';
import { findPlayerById } from '@app/utils/game/game-player-query.utils';
import { GameType } from '@common/enum/game-type.enum';
import { Game, PendingFlagTransfer } from '@common/interface/game.interface';
import { Player, TeamNumber } from '@common/interface/player.interface';
import { Injectable } from '@nestjs/common';

@Injectable()
export class GameCtfWinService {
    // eslint-disable-next-line max-params -- Winner determination requires coordination between player state, game store updates, socket emissions, turn lifecycle management, and game join state cleanup.
    constructor(
        private readonly winnerService: WinnerService,
        private readonly playerService: PlayerService,
        private readonly socketEmitService: SocketEmitService,
        private readonly gameStoreService: GameStoreService,
        private readonly turnLifecycleService: TurnLifecycleService,
        private readonly gameJoinService: GameJoinService,
    ) {}

    async resolveFlagReturnWin(game: Game, playerId: string): Promise<boolean> {
        if (game.gameMap.gameType !== GameType.Ctf) {
            return false;
        }

        const player = findPlayerById(playerId, game);
        if (!player) {
            return false;
        }

        const position = player.state.position;
        const startingPoint = player.state.startingPoint;
        if (!player.state.hasFlag || !position || !startingPoint) {
            return false;
        }

        const isAtStartingPoint = position.x === startingPoint.x && position.y === startingPoint.y;
        if (!isAtStartingPoint) {
            return false;
        }

        const winnerPlayerIds = this.determineCtfWinnerIds(game, player);
        this.emitCtfFlagReturnWinLog(game, winnerPlayerIds);

        const fullGame = game as FullGame;
        this.incrementCurrentTurnCounter(fullGame);
        await this.gameStoreService.updateGame(fullGame);
        this.winnerService.handleGameOver(fullGame, winnerPlayerIds);
        this.cleanupGame(game.id); // Caller is responsible for cleanup
        return true;
    }

    resolveTransferWinnerCandidate(game: Game, pendingTransfer: PendingFlagTransfer): Player | null {
        const winnerName = pendingTransfer.direction === 'offer' ? pendingTransfer.targetName : pendingTransfer.initiatorName;
        return game.players.find((player) => player.name === winnerName && !player.state.hasLeftGame) ?? null;
    }

    cancelGameIfTeamEliminated(game: Game): boolean {
        if (!game.isStarted || game.gameMap.gameType !== GameType.Ctf) {
            return false;
        }

        const activePlayers = game.players.filter((player) => !player.state.hasLeftGame);
        const hasTeamZeroPlayer = activePlayers.some((player) => player.team === 0);
        const hasTeamOnePlayer = activePlayers.some((player) => player.team === 1);

        if (hasTeamZeroPlayer && hasTeamOnePlayer) {
            return false;
        }

        for (const player of activePlayers) {
            this.notifyTeamEliminationCancellation(game.id, player);
        }

        this.socketEmitService.emitGameCancelled(game.id);
        this.gameStoreService.clearFinishedGame(game.id);
        this.cleanupGame(game.id);
        return true;
    }

    private notifyTeamEliminationCancellation(gameId: string, player: Player): void {
        const socketId = this.playerService.getSocketIdFromPlayerId(gameId, player.id);
        if (socketId) {
            this.socketEmitService.emitClosedGameRoom(socketId, gameId, {
                reason: CTF_TEAM_ELIMINATED_CANCELLED_MESSAGE,
            });
            return;
        }

        this.handleSocketlessTeamEliminationCancellation(gameId, player);
    }

    private handleSocketlessTeamEliminationCancellation(gameId: string, player: Player): void {
        if (!player.isVirtual) {
            return;
        }

        this.playerService.unregisterPlayerSocket(gameId, player.id);
    }

    private determineCtfWinnerIds(game: Game, player: Player): string[] {
        if (typeof player.team === 'undefined') {
            return [player.id];
        }

        const winners = this.getWinningTeamPlayers(game, player.team);
        if (winners.length === 0) {
            return [player.id];
        }

        return winners.map((winner) => winner.id);
    }

    private getWinningTeamPlayers(game: Game, team?: TeamNumber): Player[] {
        if (team === undefined) {
            return [findPlayerById(game.turnOrder[game.currentPlayerIndex], game)].filter((player): player is Player => !!player);
        }

        return game.players.filter((player) => player.team === team && !player.state.hasLeftGame);
    }

    private emitCtfFlagReturnWinLog(game: Game, winnerPlayerIds: string[]): void {
        const activePlayers = game.players.filter((currentPlayer) => !currentPlayer.state.hasLeftGame);
        const activePlayerNames = activePlayers.map((currentPlayer) => currentPlayer.name);
        const winnerNames = activePlayers
            .filter((currentPlayer) => winnerPlayerIds.includes(currentPlayer.id))
            .map((currentPlayer) => currentPlayer.name);

        const text = buildCtfFlagReturnWinLogMessage(winnerNames, activePlayerNames);

        this.socketEmitService.emitLog(game.id, {
            log: {
                text,
                playersInvolved: activePlayerNames,
                time: new Date().toISOString(),
            },
        });
    }

    private incrementCurrentTurnCounter(game: FullGame): void {
        const currentTurnPlayerId = game.turnOrder[game.currentPlayerIndex];
        if (!currentTurnPlayerId) {
            return;
        }

        const currentTurnPlayer = findPlayerById(currentTurnPlayerId, game);
        if (!currentTurnPlayer) {
            return;
        }

        currentTurnPlayer.stats.numberOfTurns++;
    }

    private cleanupGame(gameId: string): void {
        this.turnLifecycleService.cleanup(gameId);
        this.gameJoinService.cleanupGameJoin(gameId);
    }
}
