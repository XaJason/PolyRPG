import { isOutOfBounds } from '@app/services/game/shared/game-movement.utils';
import { getTileMovementCost, isCoordinatePassableByTerrain, isTileOccupied } from '@app/services/game/shared/game.utils';
import { MOVEMENTS } from '@common/constants';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';

interface ReachabilityQueueNode {
    cost: number;
    position: Coordinate;
}

interface ReachabilityState {
    costMap: number[][];
    queue: ReachabilityQueueNode[];
}

export function computeReachableTiles(game: Game, player: Player): Coordinate[] {
    if (player.state.remainingMoves < 0) return [];

    const start = player.state.position;

    if (!start || start.x === undefined || start.y === undefined) return [];

    const tiles = game.gameMap.tiles;
    const state: ReachabilityState = {
        costMap: initializeCostMap(tiles.length, tiles[0].length, start),
        queue: [{ cost: 0, position: start }],
    };
    const reachableTiles: Coordinate[] = [];

    while (state.queue.length > 0) {
        state.queue.sort((leftNode, rightNode) => leftNode.cost - rightNode.cost);
        const node = state.queue.shift();
        if (!node) break;

        const { cost, position } = node;
        if (cost > state.costMap[position.x][position.y]) continue;
        if (!(position.x === start.x && position.y === start.y)) reachableTiles.push({ ...position });

        processNeighbors(node, game, player, state);
    }

    return reachableTiles;
}

function processNeighbors(node: ReachabilityQueueNode, game: Game, player: Player, state: ReachabilityState): void {
    const { cost, position } = node;
    const tiles = game.gameMap.tiles;
    const rows = tiles.length;
    const cols = tiles[0].length;

    if (cost > player.state.remainingMoves) return;

    for (const direction of Object.values(MOVEMENTS)) {
        const neighbor: Coordinate = { x: position.x + direction.x, y: position.y + direction.y };
        if (isOutOfBounds(neighbor, rows, cols)) continue;
        if (!isCoordinatePassableByTerrain(game, neighbor)) continue;
        if (isTileOccupied(neighbor, { players: game.players, excludePlayerId: player.id })) continue;

        const newCost = cost + getTileMovementCost(game, neighbor);
        if (newCost > player.state.remainingMoves) continue;
        if (newCost >= state.costMap[neighbor.x][neighbor.y]) continue;

        state.costMap[neighbor.x][neighbor.y] = newCost;
        state.queue.push({ cost: newCost, position: neighbor });
    }
}

function initializeCostMap(rows: number, cols: number, start: Coordinate): number[][] {
    if (start.x === undefined || start.y === undefined) throw new Error('Invalid start coordinate');
    const costMap: number[][] = Array.from({ length: rows }, () => Array(cols).fill(Infinity));
    costMap[start.x][start.y] = 0;
    return costMap;
}
