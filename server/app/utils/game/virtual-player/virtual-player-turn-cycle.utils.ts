import { resolveProjectedObjectiveCostThroughDoor } from '@app/utils/game/virtual-player/virtual-player-decision-projection.utils';
import { allowsOccupiedObjectiveTarget, resolveObjectiveCostAtPosition } from '@app/utils/game/virtual-player/virtual-player-decision-scoring.utils';
import { VirtualObjective } from '@app/utils/game/virtual-player/virtual-player-objective.utils';
import { MOVEMENTS } from '@common/constants';
import { Direction } from '@common/enum/direction.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';

interface TraversalCostPair {
    currentCost: number;
    nextCost: number;
}

export interface ReverseMoveProgressContext {
    game: Game;
    player: Player;
    objective: VirtualObjective;
    currentPosition: Coordinate;
    nextPosition: Coordinate;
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
        currentCost: resolveObjectiveCostAtPosition(context.game, context.player, context.objective, context.currentPosition),
        nextCost: resolveObjectiveCostAtPosition(context.game, context.player, context.objective, context.nextPosition),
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
