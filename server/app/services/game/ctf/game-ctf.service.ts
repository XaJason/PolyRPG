// Scratchpad: Uses player name (`name`), game id (`id`), and shared pending transfer state (`pendingFlagTransfer`).
import { buildFlagDroppedLogMessage, buildFlagTransferredLogMessage } from '@app/constants/game-ctf.constants';
import { findNearestTile, isFreeForFlagDrop } from '@app/services/game/shared/game-nearest-tile.utils';
import { findPlayerById, isPlayerInTurn } from '@app/services/game/shared/game-player-query.utils';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { GameType } from '@common/enum/game-type.enum';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { FlagTransferDirection, Game, PendingFlagTransfer } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import {
    FlagDropCause,
    FlagDroppedPayload,
    FlagTransferredPayload,
    FlagTransferRefusedPayload,
    FlagTransferRequestedPayload,
} from '@common/interface/socket-emit-payloads.interface';
import { Injectable } from '@nestjs/common';

interface TransferParticipants {
    previousHolder: Player;
    newHolder: Player;
}

interface TransferInitiationContext {
    initiator: Player;
    target: Player;
    direction: FlagTransferDirection;
}

@Injectable()
export class GameCtfService {
    constructor(
        private readonly socketEmitService: SocketEmitService,
        private readonly playerService: PlayerService,
    ) {}

    dropFlag(game: Game, origin: Coordinate, droppedByPlayerName: string, cause: FlagDropCause): boolean {
        if (game.gameMap.gameType !== GameType.Ctf) return false;

        const droppedByPlayer = this.resolveFlagDropPlayer(game, droppedByPlayerName);
        if (!droppedByPlayer) return false;

        const dropPosition = this.resolveDropPosition(game, origin, droppedByPlayer);
        if (!dropPosition) return false;

        const hasDropped = this.applyFlagDrop(game, droppedByPlayer, dropPosition);
        if (!hasDropped) return false;

        this.emitFlagDropped(game.id, dropPosition, droppedByPlayerName, cause);

        return true;
    }

    initiateTransfer(game: Game, initiatorName: string, targetPlayerName: string): boolean {
        if (game.gameMap.gameType !== GameType.Ctf) return false;
        if (game.pendingFlagTransfer) return false;

        const transferContext = this.resolveTransferInitiationContext(game, initiatorName, targetPlayerName);
        if (!transferContext) return false;

        transferContext.initiator.state.remainingActions--;
        game.pendingFlagTransfer = {
            initiatorName: transferContext.initiator.name,
            targetName: transferContext.target.name,
            direction: transferContext.direction,
        } satisfies PendingFlagTransfer;

        const targetSocketId = this.playerService.getSocketIdFromPlayerId(game.id, transferContext.target.id);
        if (targetSocketId) {
            const payload: FlagTransferRequestedPayload = {
                initiatorName: transferContext.initiator.name,
                direction: transferContext.direction,
            };
            this.socketEmitService.emitFlagTransferRequested(targetSocketId, payload);
        }

        return true;
    }

    resolveTransferResponse(game: Game, responderName: string, accepted: boolean): boolean {
        if (game.gameMap.gameType !== GameType.Ctf) return false;

        const pendingTransfer = game.pendingFlagTransfer;
        if (!pendingTransfer) return false;
        if (pendingTransfer.targetName !== responderName) return false;

        if (!accepted) {
            return this.resolveTransferRefused(game);
        }

        const transferParticipants = this.resolveAcceptedTransferParticipants(game, pendingTransfer);
        if (!transferParticipants) return this.resolveTransferRefused(game);

        transferParticipants.previousHolder.state.hasFlag = false;
        transferParticipants.newHolder.state.hasFlag = true;
        game.pendingFlagTransfer = null;

        const payload: FlagTransferredPayload = {
            newHolderName: transferParticipants.newHolder.name,
            previousHolderName: transferParticipants.previousHolder.name,
        };
        this.socketEmitService.emitFlagTransferred(game.id, payload);
        this.emitFlagTransferredLog(game.id, payload.previousHolderName, payload.newHolderName);

        return true;
    }

    resolveTransferRefused(game: Game): boolean {
        const pendingTransfer = game.pendingFlagTransfer;
        if (!pendingTransfer) return false;

        game.pendingFlagTransfer = null;

        const initiator = this.findPlayerByName(game, pendingTransfer.initiatorName);
        if (!initiator) return true;

        const socketId = this.playerService.getSocketIdFromPlayerId(game.id, initiator.id);
        if (!socketId) return true;

        const payload: FlagTransferRefusedPayload = {};
        this.socketEmitService.emitFlagTransferRefused(socketId, payload);
        return true;
    }

    private arePlayersAdjacent(firstPlayer: Player, secondPlayer: Player): boolean {
        const firstPosition = firstPlayer.state.position;
        const secondPosition = secondPlayer.state.position;
        if (!firstPosition || !secondPosition) return false;

        const deltaX = Math.abs(firstPosition.x - secondPosition.x);
        const deltaY = Math.abs(firstPosition.y - secondPosition.y);
        return deltaX + deltaY === 1;
    }

    private arePlayersOnSameTeam(firstPlayer: Player, secondPlayer: Player): boolean {
        return firstPlayer.team !== undefined && secondPlayer.team !== undefined && firstPlayer.team === secondPlayer.team;
    }

    private resolveFlagDropPlayer(game: Game, droppedByPlayerName: string): Player | null {
        const droppedByPlayer = this.findPlayerByName(game, droppedByPlayerName);
        if (!droppedByPlayer || !droppedByPlayer.state.hasFlag) {
            return null;
        }

        return droppedByPlayer;
    }

    private resolveDropPosition(game: Game, origin: Coordinate, droppedByPlayer: Player): Coordinate | null {
        return findNearestTile(origin, game.gameMap.tiles, (tile, position) => isFreeForFlagDrop(tile, position, game, droppedByPlayer.id));
    }

    private applyFlagDrop(game: Game, droppedByPlayer: Player, dropPosition: Coordinate): boolean {
        const dropTile = game.gameMap.tiles[dropPosition.x]?.[dropPosition.y];
        if (!dropTile) return false;

        this.removeFlagFromMap(game);
        droppedByPlayer.state.hasFlag = false;
        dropTile.object = {
            type: MapObjectType.Flag,
            cooldown: 0,
        };

        return true;
    }

    private emitFlagDropped(gameId: string, dropPosition: Coordinate, droppedByPlayerName: string, cause: FlagDropCause): void {
        const payload: FlagDroppedPayload = {
            position: { ...dropPosition },
            droppedByPlayerName,
            cause,
        };
        this.socketEmitService.emitFlagDropped(gameId, payload);
        this.socketEmitService.emitLog(gameId, {
            log: {
                text: buildFlagDroppedLogMessage(droppedByPlayerName, cause),
                playersInvolved: [droppedByPlayerName],
                time: new Date().toISOString(),
            },
        });
    }

    private resolveTransferInitiationContext(game: Game, initiatorName: string, targetPlayerName: string): TransferInitiationContext | null {
        const initiator = this.findPlayerByName(game, initiatorName);
        const target = this.findPlayerByName(game, targetPlayerName);
        if (!initiator || !target) return null;

        if (!isPlayerInTurn(initiator.id, game)) return null;
        if (initiator.state.remainingActions <= 0) return null;
        if (!this.arePlayersOnSameTeam(initiator, target)) return null;
        if (!this.arePlayersAdjacent(initiator, target)) return null;

        const initiatorHasFlag = initiator.state.hasFlag === true;
        const targetHasFlag = target.state.hasFlag === true;
        if (initiatorHasFlag === targetHasFlag) return null;

        return {
            initiator,
            target,
            direction: initiatorHasFlag ? 'offer' : 'request',
        };
    }

    private resolveAcceptedTransferParticipants(game: Game, pendingTransfer: PendingFlagTransfer): TransferParticipants | null {
        const initiator = this.findPlayerByName(game, pendingTransfer.initiatorName);
        const target = this.findPlayerByName(game, pendingTransfer.targetName);
        if (!initiator || !target) return null;

        return this.resolveTransferParticipants(initiator, target);
    }

    private emitFlagTransferredLog(gameId: string, previousHolderName: string, newHolderName: string): void {
        this.socketEmitService.emitLog(gameId, {
            log: {
                text: buildFlagTransferredLogMessage(previousHolderName, newHolderName),
                playersInvolved: [previousHolderName, newHolderName],
                time: new Date().toISOString(),
            },
        });
    }

    private findPlayerByName(game: Game, playerName: string): Player | null {
        const player = game.players.find((currentPlayer) => currentPlayer.name === playerName && !currentPlayer.state.hasLeftGame);
        if (!player) return null;

        return findPlayerById(player.id, game);
    }

    private removeFlagFromMap(game: Game): void {
        for (const row of game.gameMap.tiles) {
            for (const tile of row) {
                if (tile.object?.type !== MapObjectType.Flag) continue;
                delete tile.object;
            }
        }
    }

    private resolveTransferParticipants(initiator: Player, target: Player): TransferParticipants | null {
        if (initiator.state.hasFlag && !target.state.hasFlag) {
            return {
                previousHolder: initiator,
                newHolder: target,
            };
        }

        if (!initiator.state.hasFlag && target.state.hasFlag) {
            return {
                previousHolder: target,
                newHolder: initiator,
            };
        }

        return null;
    }
}
