import { computeWeightedPathCost } from '@app/utils/game/game-virtual-player-path.utils';
import { MOVEMENTS } from '@common/constants';
import { Direction } from '@common/enum/direction.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';

const NO_ADDITIONAL_DOOR_OPENINGS = 0;

export interface DoorObjectiveCostContext {
    game: Game;
    start: Coordinate;
    objectiveTarget: Coordinate;
    playerId: string;
    allowOccupiedTarget: boolean;
    maxAdditionalDoorOpenings?: number;
}

export function resolveBestObjectiveCostThroughDoors(context: DoorObjectiveCostContext): number {
    const directCost = resolveDirectObjectiveCost(context);
    const additionalDoorOpenings = context.maxAdditionalDoorOpenings ?? NO_ADDITIONAL_DOOR_OPENINGS;
    if (additionalDoorOpenings <= 0) {
        return directCost;
    }

    let bestCost = directCost;
    for (const doorCoordinate of getClosedDoorCoordinates(context.game)) {
        const projectedGame = buildGameWithOpenedDoor(context.game, doorCoordinate);
        const projectedCost = resolveBestObjectiveCostThroughDoors({
            ...context,
            game: projectedGame,
            maxAdditionalDoorOpenings: additionalDoorOpenings - 1,
        });
        if (projectedCost < bestCost) {
            bestCost = projectedCost;
        }
    }

    return bestCost;
}

export function resolveObjectiveCostWithOpenedDoor(context: DoorObjectiveCostContext, openedDoorCoordinate: Coordinate): number {
    const additionalDoorOpenings = context.maxAdditionalDoorOpenings ?? NO_ADDITIONAL_DOOR_OPENINGS;
    const projectedGame = buildGameWithOpenedDoor(context.game, openedDoorCoordinate);
    return resolveBestObjectiveCostThroughDoors({
        ...context,
        game: projectedGame,
        maxAdditionalDoorOpenings: additionalDoorOpenings,
    });
}

export function getClosedDoorCoordinates(game: Game): Coordinate[] {
    const closedDoors: Coordinate[] = [];
    for (let rowIndex = 0; rowIndex < game.gameMap.tiles.length; rowIndex++) {
        const rowTiles = game.gameMap.tiles[rowIndex];
        for (let columnIndex = 0; columnIndex < rowTiles.length; columnIndex++) {
            const tile = rowTiles[columnIndex];
            if (tile.terrainType === MapTerrainType.ClosedDoor && !tile.object) {
                closedDoors.push({ x: rowIndex, y: columnIndex });
            }
        }
    }

    return closedDoors;
}

export function buildGameWithAllDoorsOpened(game: Game): Game {
    const projectedTiles = game.gameMap.tiles.map((rowTiles) =>
        rowTiles.map((tile) => {
            if (tile.terrainType !== MapTerrainType.ClosedDoor || !!tile.object) {
                return tile;
            }

            return {
                ...tile,
                terrainType: MapTerrainType.OpenDoor,
            };
        }),
    );

    return {
        ...game,
        gameMap: {
            ...game.gameMap,
            tiles: projectedTiles,
        },
    };
}

export function resolveFirstClosedDoorOnDirections(game: Game, start: Coordinate, directions: Direction[]): Coordinate | null {
    let currentPosition = start;
    for (const direction of directions) {
        const movement = MOVEMENTS[direction];
        if (!movement) {
            return null;
        }

        const nextPosition = {
            x: currentPosition.x + movement.x,
            y: currentPosition.y + movement.y,
        };
        const tile = game.gameMap.tiles[nextPosition.x]?.[nextPosition.y];
        if (!tile) {
            return null;
        }

        if (tile.terrainType === MapTerrainType.ClosedDoor && !tile.object) {
            return nextPosition;
        }

        currentPosition = nextPosition;
    }

    return null;
}

function resolveDirectObjectiveCost(context: DoorObjectiveCostContext): number {
    const pathCost = computeWeightedPathCost(context.game, context.start, context.objectiveTarget, {
        excludePlayerId: context.playerId,
        allowOccupiedTarget: context.allowOccupiedTarget,
    });
    return pathCost ?? Number.POSITIVE_INFINITY;
}

function buildGameWithOpenedDoor(game: Game, openedDoorCoordinate: Coordinate): Game {
    const targetRow = game.gameMap.tiles[openedDoorCoordinate.x];
    const targetTile = targetRow?.[openedDoorCoordinate.y];
    if (!targetTile || targetTile.terrainType !== MapTerrainType.ClosedDoor || !!targetTile.object) {
        return game;
    }

    const projectedTiles = game.gameMap.tiles.map((rowTiles, rowIndex) =>
        rowTiles.map((tile, columnIndex) => {
            if (rowIndex !== openedDoorCoordinate.x || columnIndex !== openedDoorCoordinate.y) {
                return tile;
            }

            return {
                ...tile,
                terrainType: MapTerrainType.OpenDoor,
            };
        }),
    );

    return {
        ...game,
        gameMap: {
            ...game.gameMap,
            tiles: projectedTiles,
        },
    };
}
