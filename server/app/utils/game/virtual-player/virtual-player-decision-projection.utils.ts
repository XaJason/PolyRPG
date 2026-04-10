import { computeWeightedPathCost } from '@app/utils/game/game-virtual-player-path.utils';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';

interface DoorProjectionContext {
    game: Game;
    player: Player;
    position: Coordinate;
    objectiveTarget: Coordinate | null;
    objectiveCost: number;
    allowOccupiedTarget: boolean;
}

interface TraversalComparisonContext {
    prioritizeObjectivePath: boolean;
    candidateCost: number;
    candidateScore: number;
    stationaryCost: number;
    stationaryScore: number;
    candidateProjectedCost: number;
    stationaryProjectedCost: number;
}

export function resolveProjectedObjectiveCostThroughDoor(context: DoorProjectionContext): number {
    if (!context.objectiveTarget) {
        return 0;
    }

    if (Number.isFinite(context.objectiveCost)) {
        return context.objectiveCost;
    }

    return resolveBestProjectedDoorCost(context);
}

export function isTraversalCandidateBetterThanStationary(context: TraversalComparisonContext): boolean {
    const bothUnreachable = !Number.isFinite(context.candidateCost) && !Number.isFinite(context.stationaryCost);
    if (bothUnreachable && context.candidateProjectedCost !== context.stationaryProjectedCost) {
        return context.candidateProjectedCost < context.stationaryProjectedCost;
    }

    if (context.prioritizeObjectivePath) {
        if (context.candidateCost !== context.stationaryCost) {
            return context.candidateCost < context.stationaryCost;
        }

        return Number.isFinite(context.candidateCost);
    }

    if (context.candidateScore !== context.stationaryScore) {
        return context.candidateScore > context.stationaryScore;
    }

    if (context.candidateCost < context.stationaryCost) {
        return true;
    }

    if (context.candidateCost > context.stationaryCost) {
        return false;
    }

    return Number.isFinite(context.candidateCost);
}

function resolveBestProjectedDoorCost(context: DoorProjectionContext): number {
    const closedDoors = getClosedDoorCoordinates(context.game);
    let bestProjectedCost = Number.POSITIVE_INFINITY;
    for (const openedDoorCoordinate of closedDoors) {
        const projectedCost = resolveProjectedCostWithDoorOpen(context, openedDoorCoordinate);
        if (projectedCost < bestProjectedCost) {
            bestProjectedCost = projectedCost;
        }
    }

    return bestProjectedCost;
}

function getClosedDoorCoordinates(game: Game): Coordinate[] {
    const closedDoors: Coordinate[] = [];
    for (let rowIndex = 0; rowIndex < game.gameMap.tiles.length; rowIndex++) {
        for (let columnIndex = 0; columnIndex < game.gameMap.tiles[rowIndex].length; columnIndex++) {
            if (game.gameMap.tiles[rowIndex][columnIndex].terrainType === MapTerrainType.ClosedDoor) {
                closedDoors.push({ x: rowIndex, y: columnIndex });
            }
        }
    }

    return closedDoors;
}

function resolveProjectedCostWithDoorOpen(context: DoorProjectionContext, openedDoorCoordinate: Coordinate): number {
    if (!context.objectiveTarget) {
        return Number.POSITIVE_INFINITY;
    }

    const projectedCost = computeWeightedPathCost(context.game, context.position, context.objectiveTarget, {
        excludePlayerId: context.player.id,
        allowOccupiedTarget: context.allowOccupiedTarget,
        openedDoorCoordinate,
    });
    return projectedCost ?? Number.POSITIVE_INFINITY;
}
