import type { ReverseMoveProgressContext } from '@app/game/interfaces/virtual-player/virtual-player-turn-cycle.interface';
import { resolveProjectedObjectiveCostThroughDoor } from '@app/utils/game/virtual-player/virtual-player-decision-projection.utils';
import { allowsOccupiedObjectiveTarget, resolveObjectiveCostAtPosition } from '@app/utils/game/virtual-player/virtual-player-decision-scoring.utils';
import { MOVEMENTS } from '@common/common.constants';
import { Direction } from '@common/enum/direction.enum';
import { Coordinate } from '@common/interface/coordinate.interface';

interface TraversalCostPair {
    currentCost: number;
    nextCost: number;
}

export function isTwoTileOscillation(recentPositions: Coordinate[], historyLength: number): boolean {
    if (recentPositions.length < historyLength) {
        return false;
    }

    const recentOscillationWindow = recentPositions.slice(-historyLength);
    const firstPosition = recentOscillationWindow[0];
    const secondPosition = recentOscillationWindow[1];
    if (areCoordinatesEqual(firstPosition, secondPosition)) {
        return false;
    }

    return recentOscillationWindow.every((position, index) => areCoordinatesEqual(position, index % 2 === 0 ? firstPosition : secondPosition));
}

export function resolveNextPosition(position: Coordinate, direction: Direction): Coordinate {
    const movement = MOVEMENTS[direction];
    return {
        x: position.x + movement.x,
        y: position.y + movement.y,
    };
}

export function areCoordinatesEqual(first: Coordinate, second: Coordinate): boolean {
    return first.x === second.x && first.y === second.y;
}

export function isReverseMoveProgressive(context: ReverseMoveProgressContext): boolean {
    if (!context.objective.target) {
        return false;
    }

    const traversalCosts = resolveReverseMoveTraversalCosts(context);
    if (traversalCosts.nextCost < traversalCosts.currentCost) {
        return true;
    }

    if (Number.isFinite(traversalCosts.currentCost) || Number.isFinite(traversalCosts.nextCost)) {
        return false;
    }

    return isProjectedReverseMoveImproving(context, traversalCosts);
}

function resolveReverseMoveTraversalCosts(context: ReverseMoveProgressContext): TraversalCostPair {
    return {
        currentCost: resolveObjectiveCostAtPosition({
            game: context.game,
            player: context.player,
            objective: context.objective,
            position: context.currentPosition,
        }),
        nextCost: resolveObjectiveCostAtPosition({
            game: context.game,
            player: context.player,
            objective: context.objective,
            position: context.nextPosition,
        }),
    };
}

function isProjectedReverseMoveImproving(context: ReverseMoveProgressContext, traversalCosts: TraversalCostPair): boolean {
    const allowOccupiedTarget = allowsOccupiedObjectiveTarget(context.objective.mode);
    const currentProjectedCost = resolveProjectedObjectiveCostThroughDoor({
        game: context.game,
        player: context.player,
        position: context.currentPosition,
        objectiveTarget: context.objective.target,
        objectiveCost: traversalCosts.currentCost,
        allowOccupiedTarget,
    });
    const nextProjectedCost = resolveProjectedObjectiveCostThroughDoor({
        game: context.game,
        player: context.player,
        position: context.nextPosition,
        objectiveTarget: context.objective.target,
        objectiveCost: traversalCosts.nextCost,
        allowOccupiedTarget,
    });

    return nextProjectedCost < currentProjectedCost;
}
