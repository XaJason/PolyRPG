import { DomainEvents } from '@app/enum/domain-events.enum';
import { PlayerAttackPayloadDto } from '@app/model/dto/socket/socket-game-action.payload.dto';
import { GameInteractionPayloadDto } from '@app/model/dto/socket/socket-game-interaction.payload.dto';
import { GameStoreService } from '@app/services/game/game-store.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { BATTLES_WON_VICTORY_THRESHOLD, MOVEMENTS, TILE_MOVEMENT_COST } from '@common/constants';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { Injectable } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { OnEvent } from '@nestjs/event-emitter/dist/decorators/on-event.decorator';
import { PlayerService } from '@app/services/player/player.service';

interface PathQueueNode {
    cost: number;
    position: Coordinate;
}

interface BFSState {
    costMap: number[][];
    queue: PathQueueNode[];
}

interface RespawnSearchState {
    queue: Coordinate[];
    visited: Set<string>;
    ignoredPlayerId: string;
}

@Injectable()
export class GameCombatService {
    public constructor(
        private readonly gameStoreService: GameStoreService,
        private readonly socketEmitService: SocketEmitService,
        private readonly eventEmitter: EventEmitter2,
        private readonly playerService: PlayerService,
    ) {}

    @OnEvent(DomainEvents.PlayerAttack, { async: true })
    public async playerAttack(data: PlayerAttackPayloadDto): Promise<void> {
        const game = await this.gameStoreService.getGame(data.gameId);
        const attacker = this.findPlayerById(data.playerId, game);

        if (!attacker || !this.isInTurn(data.playerId, game) || !attacker.state.remainingActions) return;

        const targetPos = {
            x: attacker.state.position.x + MOVEMENTS[data.direction].x,
            y: attacker.state.position.y + MOVEMENTS[data.direction].y,
        };
        const targetPlayer = this.getTarget(attacker, targetPos, game);

        if (!targetPlayer) return;

        attacker.state.numberOfBattlesWon++;
        attacker.state.remainingActions--;
        targetPlayer.state.position = this.findRespawnPosition(targetPlayer, game);

        await this.gameStoreService.updateGame(game);

        const newMoves = this.computeReachableTiles(game, attacker);
        const socketId = this.playerService.getSocketIdFromPlayerId(game.id, attacker.id);
        this.socketEmitService.emitMoves(socketId, { moves: newMoves });
        this.socketEmitService.emitPlayerAttacked(data.gameId, { players: game.players });

        if (this.isInTurn(targetPlayer.id, game)) {
            this.eventEmitter.emit(DomainEvents.EndTurn, {
                gameId: data.gameId,
                playerId: targetPlayer.id,
            } as GameInteractionPayloadDto);
        }

        if (attacker.state.numberOfBattlesWon >= BATTLES_WON_VICTORY_THRESHOLD) {
            this.socketEmitService.emitGameOver(data.gameId, { winnerPlayerId: attacker.id });
        }
    }

    private findPlayerById(playerId: string, game: Game): Player | null {
        return game.players.find((player) => player.id === playerId) || null;
    }

    private findPlayerByPosition(position: Coordinate, game: Game): Player | null {
        return game.players.find((player) => player.state.position.x === position.x && player.state.position.y === position.y) || null;
    }

    private isInTurn(playerId: string, game: Game): boolean {
        return game.turnOrder[game.currentPlayerIndex] === playerId;
    }

    private getTarget(attacker: Player, targetLocation: Coordinate, game: Game): Player | null {
        const targetPlayer = this.findPlayerByPosition(targetLocation, game);
        if (!targetPlayer || targetPlayer.id === attacker.id) return null;

        const attackDirection: Coordinate = {
            x: targetLocation.x - attacker.state.position.x,
            y: targetLocation.y - attacker.state.position.y,
        };

        if (Object.values(MOVEMENTS).some((movement) => movement.x === attackDirection.x && movement.y === attackDirection.y)) return targetPlayer;
        return null;
    }

    private findRespawnPosition(player: Player, game: Game): Coordinate {
        const start = player.state.startingPoint;
        if (!start) {
            return player.state.position;
        }

        if (this.isCoordinateAvailable(start, game, player.id)) {
            return { ...start };
        }

        return this.findNearestAvailableCoordinate(start, game, player.id) ?? { ...start };
    }

    private findNearestAvailableCoordinate(start: Coordinate, game: Game, ignoredPlayerId: string): Coordinate | null {
        const state: RespawnSearchState = {
            queue: [{ ...start }],
            visited: new Set<string>([`${start.x},${start.y}`]),
            ignoredPlayerId,
        };

        while (state.queue.length > 0) {
            const current = state.queue.shift();
            if (!current) break;

            const result = this.visitRespawnNeighbors(current, game, state);
            if (result) return result;
        }

        return null;
    }

    private visitRespawnNeighbors(current: Coordinate, game: Game, state: RespawnSearchState): Coordinate | null {
        const rows = game.gameMap.tiles.length;
        const cols = game.gameMap.tiles[0].length;

        for (const direction of Object.values(MOVEMENTS)) {
            const neighbor: Coordinate = { x: current.x + direction.x, y: current.y + direction.y };
            if (this.isOutOfBounds(neighbor, rows, cols)) continue;

            const key = `${neighbor.x},${neighbor.y}`;
            if (state.visited.has(key)) continue;
            state.visited.add(key);

            if (this.isCoordinateAvailable(neighbor, game, state.ignoredPlayerId)) return { ...neighbor };
            if (this.getCost(game, neighbor) !== -1) state.queue.push(neighbor);
        }

        return null;
    }

    private isCoordinateAvailable(coordinate: Coordinate, game: Game, ignoredPlayerId: string): boolean {
        if (this.getCost(game, coordinate) === -1) {
            return false;
        }

        return !game.players.some(
            (player) => player.id !== ignoredPlayerId && player.state.position?.x === coordinate.x && player.state.position?.y === coordinate.y,
        );
    }

    private computeReachableTiles(game: Game, player: Player): Coordinate[] {
        const start = player.state.position;
        const tiles = game.gameMap.tiles;
        const bfsState: BFSState = {
            costMap: this.initializeCostMap(tiles.length, tiles[0].length, start),
            queue: [{ cost: 0, position: start }],
        };
        const reachableTiles: Coordinate[] = [];

        while (bfsState.queue.length > 0) {
            bfsState.queue.sort((a, b) => a.cost - b.cost);
            const node = bfsState.queue.shift();
            if (!node) break;

            const { cost, position } = node;
            if (cost > bfsState.costMap[position.x][position.y]) continue;
            if (!(position.x === start.x && position.y === start.y)) reachableTiles.push({ ...position });

            this.processNeighbors(node, game, player, bfsState);
        }

        return reachableTiles;
    }

    private processNeighbors(node: PathQueueNode, game: Game, player: Player, bfsState: BFSState): void {
        const { cost, position } = node;
        const rows = game.gameMap.tiles.length;
        const cols = game.gameMap.tiles[0].length;

        for (const direction of Object.values(MOVEMENTS)) {
            const neighbor: Coordinate = { x: position.x + direction.x, y: position.y + direction.y };
            if (this.isOutOfBounds(neighbor, rows, cols)) continue;
            if (this.isTileBlocked(neighbor, game, player)) continue;

            const newCost = cost + this.getCost(game, neighbor);
            if (newCost <= player.state.remainingMoves && newCost < bfsState.costMap[neighbor.x][neighbor.y]) {
                bfsState.costMap[neighbor.x][neighbor.y] = newCost;
                bfsState.queue.push({ cost: newCost, position: neighbor });
            }
        }
    }

    private initializeCostMap(rows: number, cols: number, start: Coordinate): number[][] {
        const costMap: number[][] = Array.from({ length: rows }, () => Array(cols).fill(Infinity));
        costMap[start.x][start.y] = 0;
        return costMap;
    }

    private isTileBlocked(neighbor: Coordinate, game: Game, player: Player): boolean {
        const terrainCost = this.getCost(game, neighbor);
        if (terrainCost === -1) return true;

        return game.players.some(
            (occupyingPlayer) =>
                occupyingPlayer.id !== player.id &&
                occupyingPlayer.state.position?.x === neighbor.x &&
                occupyingPlayer.state.position?.y === neighbor.y,
        );
    }

    private isOutOfBounds(neighbor: Coordinate, rows: number, cols: number): boolean {
        return neighbor.x < 0 || neighbor.x >= rows || neighbor.y < 0 || neighbor.y >= cols;
    }

    private getCost(game: Game, coordinate: Coordinate): number {
        return TILE_MOVEMENT_COST[game.gameMap.tiles[coordinate.x][coordinate.y].terrainType];
    }
}
