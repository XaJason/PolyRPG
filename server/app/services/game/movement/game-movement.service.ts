import { InternalTeleportPayload } from '@app/common/interfaces/events/domain-event-payloads.interface';
import { FullGame } from '@app/game/interfaces/full-game.interface';
import { PlayerActionPayloadDto, PlayerMovePayloadDto } from '@app/model/dto/socket/socket-game-action.payload.dto';
import { GameCtfService } from '@app/services/game/ctf/game-ctf.service';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { computeReachableTiles } from '@app/utils/game/game-movement-reachability.utils';
import { getTargetPosition } from '@app/utils/game/game-movement.utils';
import { findPlayerById, findPlayerByPosition, isPlayerInTurn } from '@app/utils/game/game-player-query.utils';
import { markDoorManipulated, markVisitedTile, recordFlagHolder } from '@app/utils/game/game-stats-tracker.utils';
import { hasUsableAction } from '@app/utils/game/game-turn-action.utils';
import { getTileMovementCost, isTerrainTileFree } from '@app/utils/game/game.utils';
import { MOVEMENTS } from '@common/common.constants';
import { GameType } from '@common/enum/game-type.enum';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { Tile } from '@common/interface/tile.interface';
import { Injectable } from '@nestjs/common';

interface MovementResult {
    game: Game;
    shouldEndTurn: boolean;
    playerId: string;
}

interface DoorToggleContext {
    player: Player;
    tile: Tile;
    doorPosition: Coordinate;
}

@Injectable()
export class GameMovementService {
    constructor(
        private readonly gameStoreService: GameStoreService,
        private readonly socketEmitService: SocketEmitService,
        private readonly playerService: PlayerService,
        private readonly gameCtfService: GameCtfService,
    ) {}

    async handlePlayerMove(data: PlayerMovePayloadDto): Promise<MovementResult | null> {
        const game = await this.gameStoreService.getFullGame(data.gameId);
        const player = findPlayerById(data.playerId, game);

        if (!player || player.state.remainingMoves < 0 || !isPlayerInTurn(data.playerId, game)) return null;
        if (game.pendingFlagTransfer?.initiatorName === player.name) return null;

        const movement = MOVEMENTS[data.direction];
        const newPos = { x: player.state.position.x + movement.x, y: player.state.position.y + movement.y };

        const reachableTiles = computeReachableTiles(game, player);
        if (!reachableTiles.some((tile) => tile.x === newPos.x && tile.y === newPos.y)) return null;

        const movementCost = getTileMovementCost(game, newPos);
        player.state.position = newPos;
        player.state.remainingMoves -= movementCost;
        markVisitedTile(game, player, player.state.position);
        this.handleFlagPickup(game, player);
        this.socketEmitService.emitPlayerMoved(data.gameId, { players: game.players });
        const newMovesCount = this.emitNewMoves(player, game);

        await this.updatePlayer(player, game);

        return {
            game,
            shouldEndTurn: newMovesCount === 0 && !hasUsableAction(game, player),
            playerId: data.playerId,
        };
    }

    async handleTeleport(data: InternalTeleportPayload): Promise<MovementResult | null> {
        const requesterInfo = this.playerService.getPlayerAndGameFromSocketId(data.socketId);
        if (!requesterInfo || requesterInfo.playerId !== data.playerId) return null;
        if (requesterInfo.gameId !== data.gameId) return null;

        const game = await this.gameStoreService.getFullGame(data.gameId);
        if (!game.debugMode) return null;

        const player = findPlayerById(requesterInfo.playerId, game);
        if (!player || !isPlayerInTurn(player.id, game)) return null;
        if (!isTerrainTileFree(data.destination, { game, players: game.players })) return null;

        player.state.position = { ...data.destination };
        markVisitedTile(game, player, player.state.position);
        this.handleFlagPickup(game, player);
        await this.updatePlayer(player, game);
        this.socketEmitService.emitPlayerTeleported(data.gameId, {
            players: game.players,
            teleportedPlayerId: player.id,
        });
        const newMovesCount = this.emitNewMoves(player, game);

        return {
            game,
            shouldEndTurn: newMovesCount === 0 && !hasUsableAction(game, player),
            playerId: player.id,
        };
    }

    async toggleDoor(data: PlayerActionPayloadDto): Promise<MovementResult | null> {
        const game = await this.gameStoreService.getFullGame(data.gameId);

        const context = this.resolveDoorToggleContext(data, game);
        if (!context) return;
        const player = context.player;

        player.state.remainingActions--;
        const wasOpen = context.tile.terrainType === MapTerrainType.OpenDoor;
        context.tile.terrainType = wasOpen ? MapTerrainType.ClosedDoor : MapTerrainType.OpenDoor;
        markDoorManipulated(game, context.doorPosition);
        await this.gameStoreService.updateGame(game);

        this.socketEmitService.emitLog(data.gameId, {
            log: {
                text: `${player.name} a ${wasOpen ? 'fermé' : 'ouvert'} une porte.`,
                playersInvolved: [player.name],
                time: new Date().toISOString(),
            },
        });

        const newMovesCount = this.emitNewMoves(player, game);
        const shouldEndTurn = newMovesCount === 0 && !hasUsableAction(game, player);

        return {
            game,
            shouldEndTurn,
            playerId: data.playerId,
        };
    }

    private resolveDoorToggleContext(data: PlayerActionPayloadDto, game: Game): DoorToggleContext | null {
        const player = findPlayerById(data.playerId, game);
        if (!player || !isPlayerInTurn(data.playerId, game)) return null;
        if (!player.state.position) return null;
        if (player.state.remainingActions <= 0) return null;

        const targetPosition = getTargetPosition(player, data.direction);
        const tile = game.gameMap.tiles[targetPosition.x][targetPosition.y];

        const isDoor = tile.terrainType === MapTerrainType.OpenDoor || tile.terrainType === MapTerrainType.ClosedDoor;
        if (!isDoor) return null;
        if (tile.object) return null;
        if (findPlayerByPosition(targetPosition, game) !== null) return null;

        return { player, tile, doorPosition: targetPosition };
    }

    private tryPickUpFlag(game: Game, player: Player): boolean {
        if (game.gameMap.gameType !== GameType.Ctf || player.state.hasFlag) {
            return false;
        }

        const position = player.state.position;
        if (!position) {
            return false;
        }

        const tile = game.gameMap.tiles[position.x]?.[position.y];
        if (!tile || tile.object?.type !== MapObjectType.Flag) {
            return false;
        }

        player.state.hasFlag = true;
        recordFlagHolder(game as FullGame, player.id);
        delete tile.object;
        return true;
    }

    private handleFlagPickup(game: Game, player: Player): void {
        if (this.tryPickUpFlag(game, player)) {
            this.gameCtfService.emitFlagPickedUpLog(game.id, player.name);
            this.socketEmitService.emitUpdateGame({ game });
        }
    }

    private emitNewMoves(player: Player, game: Game): number {
        const newMoves = computeReachableTiles(game, player);
        const socketId = this.playerService.getSocketIdFromPlayerId(game.id, player.id);
        if (!socketId) return newMoves.length;

        this.socketEmitService.emitMoves(socketId, { moves: newMoves });
        return newMoves.length;
    }

    private async updatePlayer(player: Player, game: Game): Promise<void> {
        game.players = game.players.map((currentPlayer) => (currentPlayer.id === player.id ? player : currentPlayer));
        await this.gameStoreService.updateGame(game);
    }
}
