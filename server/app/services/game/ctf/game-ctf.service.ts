import { buildFlagDroppedLogMessage, buildFlagPickedUpLogMessage, buildFlagTransferredLogMessage } from '@app/constants/game-ctf.constants';
import { recordFlagHolder } from '@app/utils/game/game-stats-tracker.utils';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { findNearestTile, isFreeForFlagDrop } from '@app/utils/game/game-nearest-tile.utils';
import { findPlayerById, isPlayerInTurn } from '@app/utils/game/game-player-query.utils';
import { GameType } from '@common/enum/game-type.enum';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { FlagTransferDirection, Game, PendingFlagTransfer } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { FullGame } from '@app/game/interfaces/full-game.interface';
import { FlagDropCause } from '@common/interface/socket-emit-payloads.interface';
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

interface FlagDropOptions {
    cause: FlagDropCause;
    excludeDroppedPlayerFromOccupancy?: boolean;
}

@Injectable()
export class GameCtfService {
    constructor(private readonly socketEmitService: SocketEmitService) {}

    dropFlag(game: Game, origin: Coordinate, droppedByPlayerName: string, options: FlagDropOptions): boolean {
        if (game.gameMap.gameType !== GameType.Ctf) return false;

        const droppedByPlayer = this.resolveFlagDropPlayer(game, droppedByPlayerName);
        if (!droppedByPlayer) return false;

        const dropPosition = this.resolveDropPosition(game, origin, droppedByPlayer, options);
        if (!dropPosition) return false;

        const hasDropped = this.applyFlagDrop(game, droppedByPlayer, dropPosition);
        if (!hasDropped) return false;

        this.emitFlagDropped(game.id, dropPosition, droppedByPlayerName, options.cause);

        return true;
    }

    emitFlagPickedUpLog(gameId: string, playerName: string): void {
        this.socketEmitService.emitLog(gameId, {
            log: {
                text: buildFlagPickedUpLogMessage(playerName),
                playersInvolved: [playerName],
                time: new Date().toISOString(),
            },
        });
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
        recordFlagHolder(game as FullGame, transferParticipants.newHolder.id);
        game.pendingFlagTransfer = null;

        this.emitFlagTransferredLog(game.id, transferParticipants.previousHolder.name, transferParticipants.newHolder.name);

        return true;
    }

    resolveTransferRefused(game: Game): boolean {
        const pendingTransfer = game.pendingFlagTransfer;
        if (!pendingTransfer) return false;

        game.pendingFlagTransfer = null;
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
        return firstPlayer.team !== undefined && firstPlayer.team === secondPlayer.team;
    }

    private resolveFlagDropPlayer(game: Game, droppedByPlayerName: string): Player | null {
        const droppedByPlayer = this.findPlayerByName(game, droppedByPlayerName);
        if (!droppedByPlayer || !droppedByPlayer.state.hasFlag) {
            return null;
        }

        return droppedByPlayer;
    }

    private resolveDropPosition(game: Game, origin: Coordinate, droppedByPlayer: Player, options: FlagDropOptions): Coordinate | null {
        const ignoredPlayerId = options.excludeDroppedPlayerFromOccupancy === false ? undefined : droppedByPlayer.id;
        return findNearestTile(origin, game.gameMap.tiles, (tile, position) => isFreeForFlagDrop(tile, position, game, ignoredPlayerId));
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

        const initiatorHasFlag = initiator.state.hasFlag;
        const targetHasFlag = target.state.hasFlag;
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
