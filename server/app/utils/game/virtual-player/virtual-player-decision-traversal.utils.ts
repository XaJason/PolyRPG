import { MAX_ADDITIONAL_DOOR_OPENINGS, NON_PRIORITY_DOOR_IMPROVEMENT_MARGIN } from '@app/constants/virtual-player-decision.constants';
import { VirtualActionType } from '@app/enum/virtual-action-type.enum';
import { VirtualAction } from '@app/game/interfaces/virtual-player-action.interface';
import type { MovementScoreContext } from '@app/game/interfaces/virtual-player/virtual-player-decision-scoring.interface';
import type { TraversalContext } from '@app/game/interfaces/virtual-player/virtual-player-decision-traversal.interface';
import type { VirtualObjective } from '@app/game/interfaces/virtual-player/virtual-player-objective.interface';
import { getTargetPosition } from '@app/utils/game/game-movement.utils';
import { findDirectionsTowards, listMovableDirections } from '@app/utils/game/game-virtual-player-path.utils';
import { isDoorToggleCandidate } from '@app/utils/game/virtual-player/virtual-player-action-selection.utils';
import {
    isTraversalCandidateBetterThanStationary,
    resolveProjectedObjectiveCostThroughDoor,
} from '@app/utils/game/virtual-player/virtual-player-decision-projection.utils';
import {
    allowsOccupiedObjectiveTarget,
    resolveObjectiveCostAfterMove,
    resolveObjectiveCostAtPosition,
    scoreMovementOption,
    shouldPrioritizeObjectivePath,
} from '@app/utils/game/virtual-player/virtual-player-decision-scoring.utils';
import {
    buildGameWithAllDoorsOpened,
    resolveFirstClosedDoorOnDirections,
    resolveObjectiveCostWithOpenedDoor,
} from '@app/utils/game/virtual-player/virtual-player-door-evaluation.utils';
import { areCoordinatesEqual, findNearestEnemy } from '@app/utils/game/virtual-player/virtual-player-objective.utils';
import { ACTIONABLE_DIRECTIONS } from '@common/common.constants';
import { Direction } from '@common/enum/direction.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';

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

interface DoorCandidateBuildContext {
    game: Game;
    player: Player;
    direction: Direction;
    targetPosition: ReturnType<typeof getTargetPosition>;
    start: ReturnType<typeof getTargetPosition>;
    objectiveTarget: ReturnType<typeof getTargetPosition>;
    allowOccupiedTarget: boolean;
}

interface DoorCandidateSelectionContext {
    game: Game;
    player: Player;
    preferredDoorTarget: ReturnType<typeof getTargetPosition> | null;
    baseBuildContext: Omit<DoorCandidateBuildContext, 'direction' | 'targetPosition'>;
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
    const playerState = context.player.state;
    const currentPosition = playerState.position;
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
    const stationaryObjectiveCost = resolveStationaryObjectiveCost(context, currentPosition);
    const score = scoreMovementOption(scoreContext, currentPosition, stationaryObjectiveCost.objectiveCost);
    return {
        score,
        objectiveCost: stationaryObjectiveCost.objectiveCost,
        projectedObjectiveCost: stationaryObjectiveCost.projectedObjectiveCost,
    };
}

function resolveStationaryObjectiveCost(
    context: TraversalContext,
    currentPosition: Coordinate,
): { objectiveCost: number; projectedObjectiveCost: number } {
    const objectiveCost = resolveObjectiveCostAtPosition({
        game: context.game,
        player: context.player,
        objective: context.objective,
        position: currentPosition,
    });

    return {
        objectiveCost,
        projectedObjectiveCost: resolveProjectedObjectiveCostThroughDoor({
            game: context.game,
            player: context.player,
            position: currentPosition,
            objectiveTarget: context.objective.target,
            objectiveCost,
            allowOccupiedTarget: allowsOccupiedObjectiveTarget(context.objective.mode),
        }),
    };
}

function resolveBestMoveCandidate(selectionContext: MoveCandidateSelectionContext): MoveCandidate | null {
    const { context, movableDirections } = selectionContext;
    const playerState = context.player.state;
    if (playerState.remainingMoves < 0 || movableDirections.length === 0) {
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
    const objectiveCost = resolveObjectiveCostAfterMove({
        game: scoreContext.game,
        player: scoreContext.player,
        objective: scoreContext.objective,
        nextPosition,
    });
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
    if (player.state.remainingActions <= 0 || !objective.target || !player.state.position) {
        return null;
    }

    const selectionContext: DoorCandidateSelectionContext = {
        game,
        player,
        preferredDoorTarget: resolvePreferredObjectiveDoorTarget(game, player, objective),
        baseBuildContext: {
            game,
            player,
            start: player.state.position,
            objectiveTarget: objective.target,
            allowOccupiedTarget: allowsOccupiedObjectiveTarget(objective.mode),
        },
    };

    let bestCandidate: DoorCandidate | null = null;
    for (const direction of ACTIONABLE_DIRECTIONS) {
        const doorCandidate = buildDoorCandidateForDirection(selectionContext, direction);
        if (!doorCandidate) {
            continue;
        }

        if (isDoorCandidateBetter(doorCandidate, bestCandidate)) {
            bestCandidate = doorCandidate;
        }
    }

    return bestCandidate;
}

function buildDoorCandidateForDirection(selectionContext: DoorCandidateSelectionContext, direction: Direction): DoorCandidate | null {
    const targetPosition = getTargetPosition(selectionContext.player, direction);
    if (!isDoorToggleCandidate(selectionContext.game, selectionContext.player, targetPosition)) {
        return null;
    }

    if (!isDoorTargetPreferred(selectionContext.preferredDoorTarget, targetPosition)) {
        return null;
    }

    return buildDoorCandidate({
        ...selectionContext.baseBuildContext,
        direction,
        targetPosition,
    });
}

function isDoorTargetPreferred(
    preferredDoorTarget: ReturnType<typeof getTargetPosition> | null,
    targetPosition: ReturnType<typeof getTargetPosition>,
): boolean {
    if (!preferredDoorTarget) {
        return true;
    }

    return areCoordinatesEqual(preferredDoorTarget, targetPosition);
}

function isDoorCandidateBetter(candidate: DoorCandidate, currentBest: DoorCandidate | null): boolean {
    return !currentBest || candidate.objectiveCost < currentBest.objectiveCost;
}

function resolvePreferredObjectiveDoorTarget(game: Game, player: Player, objective: VirtualObjective): ReturnType<typeof getTargetPosition> | null {
    if (!player.state.position || !objective.target) {
        return null;
    }

    const projectedGame = buildGameWithAllDoorsOpened(game);
    const projectedDirections =
        findDirectionsTowards(projectedGame, player, {
            target: objective.target,
            allowOccupiedTarget: allowsOccupiedObjectiveTarget(objective.mode),
        }) ?? [];
    if (projectedDirections.length === 0) {
        return null;
    }

    return resolveFirstClosedDoorOnDirections(game, player.state.position, projectedDirections);
}

function buildDoorCandidate(context: DoorCandidateBuildContext): DoorCandidate {
    const objectiveCost = resolveObjectiveCostWithOpenedDoor(
        {
            game: context.game,
            start: context.start,
            objectiveTarget: context.objectiveTarget,
            playerId: context.player.id,
            allowOccupiedTarget: context.allowOccupiedTarget,
            maxAdditionalDoorOpenings: MAX_ADDITIONAL_DOOR_OPENINGS,
        },
        context.targetPosition,
    );

    return { direction: context.direction, objectiveCost };
}

function resolveBestTraversalAction(selectionContext: TraversalSelectionContext): VirtualAction | null {
    const { objective, moveCandidate, doorCandidate } = selectionContext;
    if (!moveCandidate && !doorCandidate) {
        return null;
    }

    if (!doorCandidate && moveCandidate) {
        return { type: VirtualActionType.Move, direction: moveCandidate.direction };
    }

    if (!moveCandidate && doorCandidate) {
        return { type: VirtualActionType.Door, direction: doorCandidate.direction };
    }

    const bestMove = moveCandidate as MoveCandidate;
    const bestDoor = doorCandidate as DoorCandidate;
    if (shouldPickDoorAction(objective.mode, bestMove.objectiveCost, bestDoor.objectiveCost)) {
        return { type: VirtualActionType.Door, direction: bestDoor.direction };
    }

    return { type: VirtualActionType.Move, direction: bestMove.direction };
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
