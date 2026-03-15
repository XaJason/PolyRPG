import { isOutOfBounds } from '@app/utils/location-helper.util';
import { MOVEMENTS, TILE_MOVEMENT_COST } from '@common/constants';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { Injectable } from '@nestjs/common';

interface PathQueueNode {
    cost: number;
    position: Coordinate;
}

interface BFSState {
    costMap: number[][];
    queue: PathQueueNode[];
}

@Injectable()
export class GameCombatReachabilityService {
    public static computeReachableTiles(game: Game, player: Player): Coordinate[] {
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

    private static processNeighbors(node: PathQueueNode, game: Game, player: Player, bfsState: BFSState): void {
        const { cost, position } = node;
        const tiles = game.gameMap.tiles;
        const rows = tiles.length;
        const cols = tiles[0].length;

        for (const direction of Object.values(MOVEMENTS)) {
            const neighbor: Coordinate = { x: position.x + direction.x, y: position.y + direction.y };
            if (isOutOfBounds(neighbor, rows, cols)) continue;
            if (this.isTileBlocked(neighbor, game, player)) continue;

            const newCost = cost + this.getCost(game, neighbor);
            if (newCost <= player.state.remainingMoves && newCost < bfsState.costMap[neighbor.x][neighbor.y]) {
                bfsState.costMap[neighbor.x][neighbor.y] = newCost;
                bfsState.queue.push({ cost: newCost, position: neighbor });
            }
        }
    }

    private static initializeCostMap(rows: number, cols: number, start: Coordinate): number[][] {
        const costMap: number[][] = Array.from({ length: rows }, () => Array(cols).fill(Infinity));
        costMap[start.x][start.y] = 0;
        return costMap;
    }

    private static isTileBlocked(neighbor: Coordinate, game: Game, player: Player): boolean {
        const terrainCost = this.getCost(game, neighbor);
        if (terrainCost === -1) return true;

        return game.players.some(
            (occupyingPlayer) =>
                occupyingPlayer.id !== player.id &&
                occupyingPlayer.state.position?.x === neighbor.x &&
                occupyingPlayer.state.position?.y === neighbor.y,
        );
    }

    private static getCost(game: Game, coordinate: Coordinate): number {
        const tiles = game.gameMap.tiles;
        return TILE_MOVEMENT_COST[tiles[coordinate.x][coordinate.y].terrainType];
    }
}
