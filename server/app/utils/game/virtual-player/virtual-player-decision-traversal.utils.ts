import { isDoorToggleCandidate } from '@app/services/game/virtual-player/virtual-player-action-selection.utils';
import { VirtualObjective, findNearestEnemy } from '@app/services/game/virtual-player/virtual-player-objective.utils';
import { getTargetPosition } from '@app/utils/game/game-movement.utils';
import { WeightedPathCostOptions, computeWeightedPathCostFromPlayer, listMovableDirections } from '@app/utils/game/game-virtual-player-path.utils';
import {
    isTraversalCandidateBetterThanStationary,
    resolveProjectedObjectiveCostThroughDoor,
} from '@app/utils/game/virtual-player/virtual-player-decision-projection.utils';
import {
    MovementScoreContext,
    allowsOccupiedObjectiveTarget,
    resolveObjectiveCostAfterMove,
    resolveObjectiveCostAtPosition,
    scoreMovementOption,
    shouldPrioritizeObjectivePath,
} from '@app/utils/game/virtual-player/virtual-player-decision-scoring.utils';
import { ACTIONABLE_DIRECTIONS } from '@common/constants';
import { Direction } from '@common/enum/direction.enum';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { VirtualAction } from '@common/interface/virtual-player-action.interface';

const NON_PRIORITY_DOOR_IMPROVEMENT_MARGIN = 0;

interface MoveCandidate {
    direction: Direction;
    score: number;
    objectiveCost: number;
    projectedObjectiveCost: number;
}

interface DoorCandidate {
    direction: Direction;
    objectiveCost: number;
}

interface StationaryCandidate {
    score: number;
    objectiveCost: number;
    projectedObjectiveCost: number;
}

export interface TraversalContext {
    game: Game;
    player: Player;
    objective: VirtualObjective;
    defensiveProfile: boolean;
}

interface MoveCandidateSelectionContext {
    context: TraversalContext;
    movableDirections: Direction[];
}

interface MoveCandidateEvaluationContext {
    scoreContext: MovementScoreContext;
    direction: Direction;
}

interface TraversalSelectionContext {
    objective: VirtualObjective;
    moveCandidate: MoveCandidate | null;
    doorCandidate: DoorCandidate | null;
}

export function resolveTraversalAction(context: TraversalContext): VirtualAction | null {
    const stationaryCandidate = resolveStationaryCandidate(context);
    const movableDirections = listMovableDirections(context.game, context.player);
    const moveCandidate = resolveWorthwhileMoveCandidate(
        resolveBestMoveCandidate({ context, movableDirections }),
        stationaryCandidate,
        context.objective.mode,
    );
    const doorCandidate = resolveWorthwhileDoorCandidate(
        resolveBestDoorCandidate(context.game, context.player, context.objective),
        stationaryCandidate,
        context.objective.mode,
    );

    return resolveBestTraversalAction({
        objective: context.objective,
        moveCandidate,
        doorCandidate,
    });
}

function resolveStationaryCandidate(context: TraversalContext): StationaryCandidate | null {
    const currentPosition = context.player.state.position;
    if (!currentPosition) {
        return null;
    }

    const nearestEnemy = findNearestEnemy(context.game, context.player);
    const scoreContext: MovementScoreContext = {
        game: context.game,
        player: context.player,
        objective: context.objective,
        nearestEnemy,
        defensiveProfile: context.defensiveProfile,
    };

    const objectiveCost = resolveObjectiveCostAtPosition(context.game, context.player, context.objective, currentPosition);
    const projectedObjectiveCost = resolveProjectedObjectiveCostThroughDoor({
        game: context.game,
        player: context.player,
        position: currentPosition,
        objectiveTarget: context.objective.target,
        objectiveCost,
        allowOccupiedTarget: allowsOccupiedObjectiveTarget(context.objective.mode),
    });
    const score = scoreMovementOption(scoreContext, currentPosition, objectiveCost);
    return {
        score,
        objectiveCost,
        projectedObjectiveCost,
    };
}

function resolveBestMoveCandidate(selectionContext: MoveCandidateSelectionContext): MoveCandidate | null {
    const { context, movableDirections } = selectionContext;
    if (context.player.state.remainingMoves < 0 || movableDirections.length === 0) {
        return null;
    }

    const nearestEnemy = findNearestEnemy(context.game, context.player);
    const scoreContext: MovementScoreContext = {
        game: context.game,
        player: context.player,
        objective: context.objective,
        nearestEnemy,
        defensiveProfile: context.defensiveProfile,
    };

    let bestCandidate: MoveCandidate | null = null;
    for (const direction of movableDirections) {
        const moveCandidate = buildMoveCandidate({ scoreContext, direction });
        if (!bestCandidate || isMoveCandidateBetter(moveCandidate, bestCandidate, context.objective.mode)) {
            bestCandidate = moveCandidate;
        }
    }

    return bestCandidate;
}

function resolveWorthwhileMoveCandidate(
    moveCandidate: MoveCandidate | null,
    stationaryCandidate: StationaryCandidate | null,
    objectiveMode: VirtualObjective['mode'],
): MoveCandidate | null {
    if (!moveCandidate || !stationaryCandidate) {
        return moveCandidate;
    }

    const isWorthwhile = isTraversalCandidateBetterThanStationary({
        prioritizeObjectivePath: shouldPrioritizeObjectivePath(objectiveMode),
        candidateCost: moveCandidate.objectiveCost,
        candidateScore: moveCandidate.score,
        stationaryCost: stationaryCandidate.objectiveCost,
        stationaryScore: stationaryCandidate.score,
        candidateProjectedCost: moveCandidate.projectedObjectiveCost,
        stationaryProjectedCost: stationaryCandidate.projectedObjectiveCost,
    });
    return isWorthwhile ? moveCandidate : null;
}

function resolveWorthwhileDoorCandidate(
    doorCandidate: DoorCandidate | null,
    stationaryCandidate: StationaryCandidate | null,
    objectiveMode: VirtualObjective['mode'],
): DoorCandidate | null {
    if (!doorCandidate || !stationaryCandidate) {
        return doorCandidate;
    }

    const isWorthwhile = isTraversalCandidateBetterThanStationary({
        prioritizeObjectivePath: shouldPrioritizeObjectivePath(objectiveMode),
        candidateCost: doorCandidate.objectiveCost,
        candidateScore: stationaryCandidate.score,
        stationaryCost: stationaryCandidate.objectiveCost,
        stationaryScore: stationaryCandidate.score,
        candidateProjectedCost: doorCandidate.objectiveCost,
        stationaryProjectedCost: stationaryCandidate.projectedObjectiveCost,
    });
    return isWorthwhile ? doorCandidate : null;
}

function buildMoveCandidate(evaluationContext: MoveCandidateEvaluationContext): MoveCandidate {
    const { scoreContext, direction } = evaluationContext;
    const nextPosition = getTargetPosition(scoreContext.player, direction);
    const objectiveCost = resolveObjectiveCostAfterMove(scoreContext.game, scoreContext.player, scoreContext.objective, nextPosition);
    const projectedObjectiveCost = resolveProjectedObjectiveCostThroughDoor({
        game: scoreContext.game,
        player: scoreContext.player,
        position: nextPosition,
        objectiveTarget: scoreContext.objective.target,
        objectiveCost,
        allowOccupiedTarget: allowsOccupiedObjectiveTarget(scoreContext.objective.mode),
    });
    const score = scoreMovementOption(scoreContext, nextPosition, objectiveCost);

    return {
        direction,
        score,
        objectiveCost,
        projectedObjectiveCost,
    };
}

function isMoveCandidateBetter(candidate: MoveCandidate, currentBest: MoveCandidate, objectiveMode: VirtualObjective['mode']): boolean {
    const bothUnreachable = !Number.isFinite(candidate.objectiveCost) && !Number.isFinite(currentBest.objectiveCost);
    if (bothUnreachable && candidate.projectedObjectiveCost !== currentBest.projectedObjectiveCost) {
        return candidate.projectedObjectiveCost < currentBest.projectedObjectiveCost;
    }

    const prioritizeObjectivePath = shouldPrioritizeObjectivePath(objectiveMode);
    if (prioritizeObjectivePath) {
        if (candidate.objectiveCost !== currentBest.objectiveCost) {
            return candidate.objectiveCost < currentBest.objectiveCost;
        }

        return candidate.score > currentBest.score;
    }

    if (candidate.score !== currentBest.score) {
        return candidate.score > currentBest.score;
    }

    return candidate.objectiveCost < currentBest.objectiveCost;
}

function resolveBestDoorCandidate(game: Game, player: Player, objective: VirtualObjective): DoorCandidate | null {
    if (player.state.remainingActions <= 0 || !objective.target) {
        return null;
    }

    let bestCandidate: DoorCandidate | null = null;
    for (const direction of ACTIONABLE_DIRECTIONS) {
        const targetPosition = getTargetPosition(player, direction);
        if (!isDoorToggleCandidate(game, player, targetPosition)) {
            continue;
        }

        const weightedPathOptions: WeightedPathCostOptions = {
            allowOccupiedTarget: allowsOccupiedObjectiveTarget(objective.mode),
            openedDoorCoordinate: targetPosition,
        };
        const objectiveCost = computeWeightedPathCostFromPlayer(game, player, objective.target, weightedPathOptions);
        if (objectiveCost === null) {
            continue;
        }

        const doorCandidate: DoorCandidate = {
            direction,
            objectiveCost,
        };

        if (!bestCandidate || doorCandidate.objectiveCost < bestCandidate.objectiveCost) {
            bestCandidate = doorCandidate;
        }
    }

    return bestCandidate;
}

function resolveBestTraversalAction(selectionContext: TraversalSelectionContext): VirtualAction | null {
    const { objective, moveCandidate, doorCandidate } = selectionContext;
    if (!moveCandidate && !doorCandidate) {
        return null;
    }

    if (!doorCandidate && moveCandidate) {
        return { type: 'move', direction: moveCandidate.direction };
    }

    if (!moveCandidate && doorCandidate) {
        return { type: 'door', direction: doorCandidate.direction };
    }

    const bestMove = moveCandidate as MoveCandidate;
    const bestDoor = doorCandidate as DoorCandidate;
    if (shouldPickDoorAction(objective.mode, bestMove.objectiveCost, bestDoor.objectiveCost)) {
        return { type: 'door', direction: bestDoor.direction };
    }

    return { type: 'move', direction: bestMove.direction };
}

function shouldPickDoorAction(objectiveMode: VirtualObjective['mode'], moveCost: number, doorCost: number): boolean {
    if (!Number.isFinite(moveCost) && Number.isFinite(doorCost)) {
        return true;
    }
    if (shouldPrioritizeObjectivePath(objectiveMode)) {
        return doorCost < moveCost;
    }

    return doorCost + NON_PRIORITY_DOOR_IMPROVEMENT_MARGIN < moveCost;
}
