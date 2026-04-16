import type { WeightedPathCostOptions } from '@app/game/interfaces/game-virtual-player-path.interface';
import type { WeightedPathOptions } from '@app/game/interfaces/game-weighted-pathfinding.interface';
import { computeReachableTiles } from '@app/utils/game/game-movement-reachability.utils';
import { findNearestTile } from '@app/utils/game/game-nearest-tile.utils';
import { findWeightedPath } from '@app/utils/game/game-weighted-pathfinding.utils';
import { isTerrainTileFree } from '@app/utils/game/game.utils';
import { MOVEMENTS } from '@common/common.constants';
import { Direction } from '@common/enum/direction.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';

interface PlayerPathCostContext {
    game: Game;
    player: Player;
    target: Coordinate;
    options: WeightedPathCostOptions;
}

interface DirectionPathContext {
    target: Coordinate;
    allowOccupiedTarget?: boolean;
}

interface WeightedPathCostContext {
    target: Coordinate;
    options?: WeightedPathOptions;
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

export function findNextDirectionTowards(game: Game, player: Player, pathContext: DirectionPathContext): Direction | null {
    const start = player.state.position;
    if (!start) {
        return null;
    }

    const allowOccupiedTarget = pathContext.allowOccupiedTarget ?? false;
    const weightedPathOptions: WeightedPathOptions = {
        excludePlayerId: player.id,
        allowOccupiedTarget,
    };
    const weightedPath = findWeightedPath(game, start, pathContext.target, weightedPathOptions);
    return weightedPath?.firstDirection ?? null;
}

export function findDirectionsTowards(game: Game, player: Player, pathContext: DirectionPathContext): Direction[] | null {
    const start = player.state.position;
    if (!start) {
        return null;
    }

    const allowOccupiedTarget = pathContext.allowOccupiedTarget ?? false;
    const weightedPathOptions: WeightedPathOptions = {
        excludePlayerId: player.id,
        allowOccupiedTarget,
    };
    const weightedPath = findWeightedPath(game, start, pathContext.target, weightedPathOptions);
    return weightedPath?.directions ?? null;
}

export function computeWeightedPathCost(game: Game, start: Coordinate, pathContext: WeightedPathCostContext): number | null {
    const weightedPath = findWeightedPath(game, start, pathContext.target, pathContext.options ?? {});
    return weightedPath?.totalCost ?? null;
}

export function computeWeightedPathCostFromPlayer(
    game: Game,
    player: Player,
    target: Coordinate,
    options: WeightedPathCostOptions = {},
): number | null {
    const playerPosition = player.state.position;
    if (!playerPosition) {
        return null;
    }

    const pathCostContext: PlayerPathCostContext = {
        game,
        player,
        target,
        options,
    };

    return resolveWeightedPathCostFromPlayer(pathCostContext);
}

export function buildPathingGameWithoutPlayers(game: Game): Game {
    return {
        ...game,
        players: [],
    };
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

function resolveWeightedPathCostFromPlayer(pathCostContext: PlayerPathCostContext): number | null {
    const weightedPathOptions: WeightedPathOptions = {
        excludePlayerId: pathCostContext.player.id,
        allowOccupiedTarget: pathCostContext.options.allowOccupiedTarget,
        openedDoorCoordinate: pathCostContext.options.openedDoorCoordinate,
    };
    const playerState = pathCostContext.player.state;
    const playerPosition = playerState.position;

    return computeWeightedPathCost(pathCostContext.game, playerPosition, {
        target: pathCostContext.target,
        options: weightedPathOptions,
    });
}

function toCoordinateKey(coordinate: Coordinate): string {
    return `${coordinate.x},${coordinate.y}`;
}
