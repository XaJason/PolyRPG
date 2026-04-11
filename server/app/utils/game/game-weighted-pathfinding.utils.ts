import { MinPriorityQueue } from '@app/utils/game/game-min-priority-queue.utils';
import { isOutOfBounds } from '@app/utils/game/game-movement.utils';
import { getTileMovementCost, isTileOccupied } from '@app/utils/game/game.utils';
import { MOVEMENTS, TILE_MOVEMENT_COST } from '@common/constants';
import { Direction } from '@common/enum/direction.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';

export interface WeightedPathOptions {
    excludePlayerId?: string;
    allowOccupiedTarget?: boolean;
    openedDoorCoordinate?: Coordinate;
}

export interface WeightedPathResult {
    totalCost: number;
    firstDirection: Direction | null;
    directions: Direction[];
}

interface PathStep {
    previousKey: string;
    direction: Direction;
}

interface SearchState {
    game: Game;
    start: Coordinate;
    target: Coordinate;
    rows: number;
    columns: number;
    options: WeightedPathOptions;
    bestCostMap: number[][];
    queue: MinPriorityQueue<Coordinate>;
    previousByKey: Map<string, PathStep>;
}

interface TraversabilityContext {
    game: Game;
    coordinate: Coordinate;
    target: Coordinate;
    options: WeightedPathOptions;
}

interface DoorOverrideContext {
    game: Game;
    coordinate: Coordinate;
    openedDoorCoordinate?: Coordinate;
}

interface QueueNode {
    coordinate: Coordinate;
    cost: number;
}

interface SearchBounds {
    rows: number;
    columns: number;
}

interface RelaxNeighborContext {
    searchState: SearchState;
    currentCost: number;
    neighbor: Coordinate;
    movementCost: number;
    currentKey: string;
    direction: Direction;
}

interface PathRouteContext {
    startKey: string;
    targetKey: string;
    previousByKey: Map<string, PathStep>;
}

interface NeighborTraversalInput {
    searchState: SearchState;
    currentNode: QueueNode;
    currentKey: string;
    direction: Direction;
    movement: Coordinate;
}

export function findWeightedPath(game: Game, start: Coordinate, target: Coordinate, options: WeightedPathOptions = {}): WeightedPathResult | null {
    const searchState = createSearchState(game, start, target, options);
    if (!searchState) {
        return null;
    }

    const startKey = toCoordinateKey(start);
    const targetKey = toCoordinateKey(target);
    if (startKey === targetKey) {
        return {
            totalCost: 0,
            firstDirection: null,
            directions: [],
        };
    }

    processSearchQueue(searchState);
    return buildSearchResult(searchState, startKey, targetKey);
}

function createSearchState(game: Game, start: Coordinate, target: Coordinate, options: WeightedPathOptions): SearchState | null {
    const bounds = resolveSearchBounds(game);
    if (!isCoordinateInBounds(start, bounds) || !isCoordinateInBounds(target, bounds)) {
        return null;
    }

    const queue = new MinPriorityQueue<Coordinate>();
    queue.push({
        priority: 0,
        value: { ...start },
    });

    return {
        game,
        start,
        target,
        rows: bounds.rows,
        columns: bounds.columns,
        options,
        bestCostMap: initializeCostMap(bounds.rows, bounds.columns, start),
        queue,
        previousByKey: new Map<string, PathStep>(),
    };
}

function processSearchQueue(searchState: SearchState): void {
    while (searchState.queue.size > 0) {
        const queueEntry = searchState.queue.pop();
        if (!queueEntry) {
            return;
        }

        const currentNode: QueueNode = {
            coordinate: queueEntry.value,
            cost: queueEntry.priority,
        };
        if (isStaleNode(searchState, currentNode)) {
            continue;
        }

        if (isSameCoordinate(currentNode.coordinate, searchState.target)) {
            return;
        }

        traverseNeighbors(searchState, currentNode);
    }
}

function traverseNeighbors(searchState: SearchState, currentNode: QueueNode): void {
    const currentKey = toCoordinateKey(currentNode.coordinate);

    for (const [directionKey, movement] of Object.entries(MOVEMENTS)) {
        const direction = Number(directionKey) as Direction;
        const relaxNeighborContext = buildRelaxNeighborContext({
            searchState,
            currentNode,
            currentKey,
            direction,
            movement,
        });
        if (!relaxNeighborContext) {
            continue;
        }

        relaxNeighbor(relaxNeighborContext);
    }
}

function buildRelaxNeighborContext(neighborTraversalInput: NeighborTraversalInput): RelaxNeighborContext | null {
    const { searchState, currentNode, currentKey, direction, movement } = neighborTraversalInput;
    const neighbor: Coordinate = {
        x: currentNode.coordinate.x + movement.x,
        y: currentNode.coordinate.y + movement.y,
    };
    if (isOutOfBounds(neighbor, searchState.rows, searchState.columns)) {
        return null;
    }

    if (!isCoordinateTraversable({ game: searchState.game, coordinate: neighbor, target: searchState.target, options: searchState.options })) {
        return null;
    }

    const movementCost = resolveMovementCostWithDoorOverride({
        game: searchState.game,
        coordinate: neighbor,
        openedDoorCoordinate: searchState.options.openedDoorCoordinate,
    });
    if (movementCost < 0) {
        return null;
    }

    return {
        searchState,
        currentCost: currentNode.cost,
        neighbor,
        movementCost,
        currentKey,
        direction,
    };
}

function relaxNeighbor(relaxNeighborContext: RelaxNeighborContext): void {
    const { searchState, currentCost, neighbor, movementCost, currentKey, direction } = relaxNeighborContext;
    const newCost = currentCost + movementCost;
    if (newCost >= searchState.bestCostMap[neighbor.x][neighbor.y]) {
        return;
    }

    searchState.bestCostMap[neighbor.x][neighbor.y] = newCost;
    searchState.previousByKey.set(toCoordinateKey(neighbor), {
        previousKey: currentKey,
        direction,
    });
    searchState.queue.push({
        priority: newCost,
        value: neighbor,
    });
}

function buildSearchResult(searchState: SearchState, startKey: string, targetKey: string): WeightedPathResult | null {
    const totalCost = searchState.bestCostMap[searchState.target.x][searchState.target.y];
    if (!Number.isFinite(totalCost)) {
        return null;
    }

    const directions = resolvePathDirections({
        startKey,
        targetKey,
        previousByKey: searchState.previousByKey,
    });
    if (!directions || directions.length === 0) {
        return null;
    }

    return {
        totalCost,
        firstDirection: directions[0],
        directions,
    };
}

function resolvePathDirections(pathRouteContext: PathRouteContext): Direction[] | null {
    let currentKey = pathRouteContext.targetKey;
    const reverseDirections: Direction[] = [];

    while (currentKey !== pathRouteContext.startKey) {
        const step = pathRouteContext.previousByKey.get(currentKey);
        if (!step) {
            return null;
        }

        reverseDirections.push(step.direction);
        currentKey = step.previousKey;
    }

    return reverseDirections.reverse();
}

function isCoordinateTraversable(traversabilityContext: TraversabilityContext): boolean {
    const movementCost = resolveMovementCostWithDoorOverride({
        game: traversabilityContext.game,
        coordinate: traversabilityContext.coordinate,
        openedDoorCoordinate: traversabilityContext.options.openedDoorCoordinate,
    });
    if (movementCost < 0) {
        return false;
    }

    const isTargetCoordinate = isSameCoordinate(traversabilityContext.coordinate, traversabilityContext.target);
    if (traversabilityContext.options.allowOccupiedTarget && isTargetCoordinate) {
        return true;
    }

    return !isTileOccupied(traversabilityContext.coordinate, {
        players: traversabilityContext.game.players,
        excludePlayerId: traversabilityContext.options.excludePlayerId,
        ignorePlayersWhoLeft: true,
    });
}

function resolveMovementCostWithDoorOverride(doorOverrideContext: DoorOverrideContext): number {
    const baseCost = getTileMovementCost(doorOverrideContext.game, doorOverrideContext.coordinate);
    if (baseCost >= 0) {
        return baseCost;
    }

    if (!doorOverrideContext.openedDoorCoordinate || !isSameCoordinate(doorOverrideContext.coordinate, doorOverrideContext.openedDoorCoordinate)) {
        return baseCost;
    }

    const tile = doorOverrideContext.game.gameMap.tiles[doorOverrideContext.coordinate.x]?.[doorOverrideContext.coordinate.y];
    if (!tile || tile.terrainType !== MapTerrainType.ClosedDoor || !!tile.object) {
        return baseCost;
    }

    return TILE_MOVEMENT_COST[MapTerrainType.OpenDoor];
}

function initializeCostMap(rows: number, columns: number, start: Coordinate): number[][] {
    const bestCostMap = Array.from({ length: rows }, () => Array(columns).fill(Infinity));
    bestCostMap[start.x][start.y] = 0;
    return bestCostMap;
}

function resolveSearchBounds(game: Game): SearchBounds {
    return {
        rows: game.gameMap.tiles.length,
        columns: game.gameMap.tiles[0]?.length ?? 0,
    };
}

function isCoordinateInBounds(coordinate: Coordinate, bounds: SearchBounds): boolean {
    return !isOutOfBounds(coordinate, bounds.rows, bounds.columns);
}

function isStaleNode(searchState: SearchState, queueNode: QueueNode): boolean {
    return queueNode.cost > searchState.bestCostMap[queueNode.coordinate.x][queueNode.coordinate.y];
}

function isSameCoordinate(first: Coordinate, second: Coordinate): boolean {
    return first.x === second.x && first.y === second.y;
}

function toCoordinateKey(coordinate: Coordinate): string {
    return `${coordinate.x},${coordinate.y}`;
}
