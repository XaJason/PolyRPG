import { PlayerActionPayloadDto, PlayerMovePayloadDto } from '@app/model/dto/socket/socket-game-action.payload.dto';
import { InternalTeleportPayload } from '@app/model/schema/events/domain-event-payloads.interface';
import { computeReachableTiles } from '@app/services/game/movement/reachability/game-movement-reachability.utils';
import { findPlayerById, findPlayerByPosition, isPlayerInTurn } from '@app/services/game/shared/game-player-query.utils';
import { hasUsableAction } from '@app/services/game/shared/game-turn-action.utils';
import { getTileMovementCost, isTerrainTileFree } from '@app/services/game/shared/game.utils';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { markVisitedTile } from '@app/services/game/stats/game-stats-tracker.utils';
import { MOVEMENTS } from '@common/constants';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { Injectable } from '@nestjs/common';
import { getTargetPosition } from '@app/services/game/shared/game-movement.utils';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';

interface MovementResult {
    game: Game;
    shouldEndTurn: boolean;
    playerId: string;
}

@Injectable()
export class GameMovementService {
    constructor(
        private readonly gameStoreService: GameStoreService,
        private readonly socketEmitService: SocketEmitService,
        private readonly playerService: PlayerService,
    ) {}

    async handlePlayerMove(data: PlayerMovePayloadDto): Promise<MovementResult | null> {
        const game = await this.gameStoreService.getFullGame(data.gameId);
        const player = findPlayerById(data.playerId, game);

        if (!player || player.state.remainingMoves < 0 || !isPlayerInTurn(data.playerId, game)) return null;

        const movement = MOVEMENTS[data.direction];
        const newPos = { x: player.state.position.x + movement.x, y: player.state.position.y + movement.y };

        const reachableTiles = computeReachableTiles(game, player);
        if (!reachableTiles.some((tile) => tile.x === newPos.x && tile.y === newPos.y)) return null;

        const movementCost = getTileMovementCost(game, newPos);
        player.state.position = newPos;
        player.state.remainingMoves -= movementCost;
        markVisitedTile(game, player, player.state.position);
        const newMoves = computeReachableTiles(game, player);
        this.socketEmitService.emitPlayerMoved(data.gameId, { players: game.players });

        const socketId = this.playerService.getSocketIdFromPlayerId(game.id, data.playerId);
        if (socketId) {
            this.socketEmitService.emitMoves(socketId, { moves: newMoves });
        }

        await this.updatePlayer(player, game);

        return {
            game,
            shouldEndTurn: newMoves.length === 0 && !hasUsableAction(game, player),
            playerId: data.playerId,
        };
    }

    async handleTeleport(data: InternalTeleportPayload): Promise<void> {
        const requesterInfo = this.playerService.getPlayerAndGameFromSocketId(data.socketId);
        if (!requesterInfo || requesterInfo.playerId !== data.playerId) return;
        if (requesterInfo.gameId !== data.gameId) return;

        const game = await this.gameStoreService.getFullGame(data.gameId);
        if (!game.debugMode) return;

        const player = findPlayerById(requesterInfo.playerId, game);
        if (!player || !isPlayerInTurn(player.id, game)) return;
        if (!isTerrainTileFree(data.destination, game, game.players)) return;

        player.state.position = { ...data.destination };
        markVisitedTile(game, player, player.state.position);
        const newMoves = computeReachableTiles(game, player);
        await this.updatePlayer(player, game);
        this.socketEmitService.emitPlayerTeleported(data.gameId, {
            players: game.players,
            teleportedPlayerId: player.id,
        });
        this.socketEmitService.emitMoves(data.socketId, { moves: newMoves });
    }

    async toggleDoor(data: PlayerActionPayloadDto) {
        const game = await this.gameStoreService.getFullGame(data.gameId);

        const currentPlayer = game.players[game.currentPlayerIndex];
        if (currentPlayer.id !== data.playerId) return;

        const playerPosition = currentPlayer.state.position;
        if (!playerPosition) return;

        const targetPosition = getTargetPosition(currentPlayer, data.direction);
        const tile = game.gameMap.tiles[targetPosition.x][targetPosition.y];

        if (tile.terrainType !== MapTerrainType.OpenDoor && tile.terrainType !== MapTerrainType.ClosedDoor) return;
        if (tile.object) return;
        if (findPlayerByPosition(targetPosition, game) !== null) return;

        if (currentPlayer.state.remainingActions <= 0) return;

        currentPlayer.state.remainingActions--;
        tile.terrainType = tile.terrainType === MapTerrainType.OpenDoor ? MapTerrainType.ClosedDoor : MapTerrainType.OpenDoor;
        await this.gameStoreService.updateGame(game);
    }

    private async updatePlayer(player: Player, game: Game): Promise<void> {
        game.players = game.players.map((currentPlayer) => (currentPlayer.id === player.id ? player : currentPlayer));
        await this.gameStoreService.updateGame(game);
    }
}
