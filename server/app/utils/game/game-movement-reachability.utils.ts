import { MinPriorityQueue } from '@app/utils/game/game-min-priority-queue.utils';
import { isOutOfBounds } from '@app/utils/game/game-movement.utils';
import { getTileMovementCost, isCoordinatePassableByTerrain } from '@app/utils/game/game.utils';
import { MOVEMENTS } from '@common/common.constants';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';

interface ReachabilityQueueNode {
    cost: number;
    position: Coordinate;
}

interface ReachabilityContext {
    rows: number;
    cols: number;
    remainingMoves: number;
    occupiedKeys: Set<string>;
}

interface ReachabilityState {
    costMap: number[][];
    queue: MinPriorityQueue<Coordinate>;
}

export function computeReachableTiles(game: Game, player: Player): Coordinate[] {
    if (player.state.remainingMoves < 0) return [];

    const start = player.state.position;

    if (!start || start.x === undefined || start.y === undefined) return [];

    const tiles = game.gameMap.tiles;
    const reachabilityContext: ReachabilityContext = {
        rows: tiles.length,
        cols: tiles[0].length,
        remainingMoves: player.state.remainingMoves,
        occupiedKeys: buildOccupiedCoordinateKeys(game, player.id),
    };
    const state: ReachabilityState = {
        costMap: initializeCostMap(reachabilityContext.rows, reachabilityContext.cols, start),
        queue: new MinPriorityQueue<Coordinate>(),
    };
    state.queue.push({ priority: 0, value: { ...start } });

    return collectReachableTiles(game, state, reachabilityContext, start);
}

function collectReachableTiles(game: Game, state: ReachabilityState, reachabilityContext: ReachabilityContext, start: Coordinate): Coordinate[] {
    const reachableTiles: Coordinate[] = [];

    while (state.queue.size > 0) {
        const queueEntry = state.queue.pop();
        if (!queueEntry) break;

        const node: ReachabilityQueueNode = {
            cost: queueEntry.priority,
            position: queueEntry.value,
        };

        if (!shouldProcessNode(node, state.costMap)) {
            continue;
        }

        if (!isStartCoordinate(node.position, start)) {
            reachableTiles.push({ ...node.position });
        }

        processNeighbors(node, game, state, reachabilityContext);
    }

    return reachableTiles;
}

function shouldProcessNode(node: ReachabilityQueueNode, costMap: number[][]): boolean {
    return node.cost <= costMap[node.position.x][node.position.y];
}

function isStartCoordinate(position: Coordinate, start: Coordinate): boolean {
    return position.x === start.x && position.y === start.y;
}

function processNeighbors(node: ReachabilityQueueNode, game: Game, state: ReachabilityState, reachabilityContext: ReachabilityContext): void {
    const { cost, position } = node;

    if (cost > reachabilityContext.remainingMoves) return;

    for (const direction of Object.values(MOVEMENTS)) {
        const neighbor: Coordinate = { x: position.x + direction.x, y: position.y + direction.y };
        if (isOutOfBounds(neighbor, reachabilityContext.rows, reachabilityContext.cols)) continue;
        if (!isCoordinatePassableByTerrain(game, neighbor)) continue;
        if (reachabilityContext.occupiedKeys.has(toCoordinateKey(neighbor))) continue;

        const newCost = cost + getTileMovementCost(game, neighbor);
        if (newCost > reachabilityContext.remainingMoves) continue;
        if (newCost >= state.costMap[neighbor.x][neighbor.y]) continue;

        state.costMap[neighbor.x][neighbor.y] = newCost;
        state.queue.push({ priority: newCost, value: neighbor });
    }
}

function buildOccupiedCoordinateKeys(game: Game, excludedPlayerId: string): Set<string> {
    const occupiedKeys = new Set<string>();

    for (const currentPlayer of game.players) {
        if (currentPlayer.id === excludedPlayerId || !currentPlayer.state.position) {
            continue;
        }

        occupiedKeys.add(toCoordinateKey(currentPlayer.state.position));
    }

    return occupiedKeys;
}

function toCoordinateKey(coordinate: Coordinate): string {
    return `${coordinate.x},${coordinate.y}`;
}

function initializeCostMap(rows: number, cols: number, start: Coordinate): number[][] {
    if (start.x === undefined || start.y === undefined) throw new Error('Coordonnées de départ invalides');
    const costMap: number[][] = Array.from({ length: rows }, () => Array(cols).fill(Infinity));
    costMap[start.x][start.y] = 0;
    return costMap;
}
