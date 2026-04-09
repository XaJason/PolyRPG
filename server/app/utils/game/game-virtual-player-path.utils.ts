import { computeReachableTiles } from '@app/utils/game/game-movement-reachability.utils';
import { isOutOfBounds } from '@app/utils/game/game-movement.utils';
import { findNearestTile } from '@app/utils/game/game-nearest-tile.utils';
import { getTileMovementCost, isTerrainTileFree } from '@app/utils/game/game.utils';
import { MOVEMENTS } from '@common/constants';
import { Direction } from '@common/enum/direction.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';

interface VisitedPathNode {
    previousKey: string;
    direction: Direction;
}

interface NeighborSearchContext {
    game: Game;
    currentCoordinate: Coordinate;
    targetKey: string;
    startKey: string;
    playerId: string;
    allowOccupiedTarget: boolean;
    rows: number;
    columns: number;
    queue: Coordinate[];
    visited: Set<string>;
    previousByKey: Map<string, VisitedPathNode>;
}

interface PathSearchState {
    game: Game;
    playerId: string;
    targetKey: string;
    startKey: string;
    allowOccupiedTarget: boolean;
    rows: number;
    columns: number;
    queue: Coordinate[];
    visited: Set<string>;
    previousByKey: Map<string, VisitedPathNode>;
}

export function listMovableDirections(game: Game, player: Player): Direction[] {
    const playerPosition = player.state.position;
    if (!playerPosition) {
        return [];
    }

    const reachableTiles = computeReachableTiles(game, player);
    const reachableKeys = new Set(reachableTiles.map((coordinate) => toCoordinateKey(coordinate)));

    const directions: Direction[] = [];
    for (const [directionKey, movement] of Object.entries(MOVEMENTS)) {
        const nextCoordinate = {
            x: playerPosition.x + movement.x,
            y: playerPosition.y + movement.y,
        };
        if (reachableKeys.has(toCoordinateKey(nextCoordinate))) {
            directions.push(Number(directionKey) as Direction);
        }
    }

    return directions;
}

export function findNextDirectionTowards(game: Game, player: Player, target: Coordinate, allowOccupiedTarget: boolean = false): Direction | null {
    const searchState = buildPathSearchState(game, player, target, allowOccupiedTarget);
    if (!searchState) {
        return null;
    }

    return searchNextDirection(searchState);
}

function buildPathSearchState(game: Game, player: Player, target: Coordinate, allowOccupiedTarget: boolean): PathSearchState | null {
    const start = player.state.position;
    if (!start) {
        return null;
    }

    const startKey = toCoordinateKey(start);
    const targetKey = toCoordinateKey(target);
    if (startKey === targetKey) {
        return null;
    }

    return {
        game,
        playerId: player.id,
        targetKey,
        startKey,
        allowOccupiedTarget,
        rows: game.gameMap.tiles.length,
        columns: game.gameMap.tiles[0]?.length ?? 0,
        queue: [{ ...start }],
        visited: new Set<string>([startKey]),
        previousByKey: new Map<string, VisitedPathNode>(),
    };
}

function searchNextDirection(searchState: PathSearchState): Direction | null {
    while (searchState.queue.length > 0) {
        const currentCoordinate = searchState.queue.shift();
        if (!currentCoordinate) {
            break;
        }

        const resolvedDirection = exploreNeighborDirections({
            game: searchState.game,
            currentCoordinate,
            targetKey: searchState.targetKey,
            startKey: searchState.startKey,
            playerId: searchState.playerId,
            allowOccupiedTarget: searchState.allowOccupiedTarget,
            rows: searchState.rows,
            columns: searchState.columns,
            queue: searchState.queue,
            visited: searchState.visited,
            previousByKey: searchState.previousByKey,
        });
        if (resolvedDirection !== null) {
            return resolvedDirection;
        }
    }

    return null;
}

function exploreNeighborDirections(context: NeighborSearchContext): Direction | null {
    for (const [directionKey, movement] of Object.entries(MOVEMENTS)) {
        const nextCoordinate = {
            x: context.currentCoordinate.x + movement.x,
            y: context.currentCoordinate.y + movement.y,
        };
        if (isOutOfBounds(nextCoordinate, context.rows, context.columns)) {
            continue;
        }

        const nextKey = toCoordinateKey(nextCoordinate);
        if (context.visited.has(nextKey)) {
            continue;
        }

        const isTarget = nextKey === context.targetKey;
        const canTraverse = isCoordinateTraversable(context.game, nextCoordinate, context.playerId, context.allowOccupiedTarget && isTarget);
        if (!canTraverse) {
            continue;
        }

        context.visited.add(nextKey);
        context.previousByKey.set(nextKey, {
            previousKey: toCoordinateKey(context.currentCoordinate),
            direction: Number(directionKey) as Direction,
        });

        if (isTarget) {
            return resolveFirstDirection(context.startKey, context.targetKey, context.previousByKey);
        }

        context.queue.push(nextCoordinate);
    }

    return null;
}

export function findNearestFreeCoordinate(game: Game, origin: Coordinate, excludedPlayerId: string): Coordinate | null {
    return findNearestTile(origin, game.gameMap.tiles, (_tile, position) => {
        return isTerrainTileFree(position, {
            game,
            players: game.players,
            excludePlayerId: excludedPlayerId,
        });
    });
}

export function getManhattanDistance(first: Coordinate, second: Coordinate): number {
    return Math.abs(first.x - second.x) + Math.abs(first.y - second.y);
}

function isCoordinateTraversable(game: Game, coordinate: Coordinate, excludedPlayerId: string, allowOccupiedTarget: boolean): boolean {
    if (allowOccupiedTarget) {
        return getTileMovementCost(game, coordinate) >= 0;
    }

    return isTerrainTileFree(coordinate, {
        game,
        players: game.players,
        excludePlayerId: excludedPlayerId,
    });
}

function resolveFirstDirection(startKey: string, targetKey: string, previousByKey: Map<string, VisitedPathNode>): Direction | null {
    let currentKey = targetKey;

    while (currentKey !== startKey) {
        const node = previousByKey.get(currentKey);
        if (!node) {
            return null;
        }

        if (node.previousKey === startKey) {
            return node.direction;
        }

        currentKey = node.previousKey;
    }

    return null;
}

function toCoordinateKey(coordinate: Coordinate): string {
    return `${coordinate.x},${coordinate.y}`;
}
