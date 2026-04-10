import { isDoorToggleCandidate } from '@app/services/game/virtual-player/virtual-player-action-selection.utils';
import { VirtualObjective, countAdjacentEnemies, findNearestEnemy, isFlagAt } from '@app/services/game/virtual-player/virtual-player-objective.utils';
import { getTargetPosition } from '@app/utils/game/game-movement.utils';
import {
    WeightedPathCostOptions,
    computeWeightedPathCost,
    computeWeightedPathCostFromPlayer,
    listMovableDirections,
} from '@app/utils/game/game-virtual-player-path.utils';
import { getTileMovementCost } from '@app/utils/game/game.utils';
import { ACTIONABLE_DIRECTIONS } from '@common/constants';
import { Direction } from '@common/enum/direction.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { VirtualAction } from '@common/interface/virtual-player-action.interface';

const DEFAULT_ENEMY_DISTANCE = 5;
const UNREACHABLE_OBJECTIVE_DISTANCE = 1000;
const OBJECTIVE_DISTANCE_WEIGHT = 4;
const OBJECTIVE_PRIORITY_WEIGHT = 2;
const RETURN_FLAG_WEIGHT = 3;
const DEFENSIVE_DISTANCE_WEIGHT = 3;
const DEFENSIVE_ADJACENT_PENALTY = 6;
const OFFENSIVE_ADJACENT_BONUS = 2;
const ENEMY_DISTANCE_PENALTY = 1;
const FLAG_CAPTURE_BONUS = 50;
const NON_PRIORITY_DOOR_IMPROVEMENT_MARGIN = 0;

interface MovementScoreContext {
    game: Game;
    player: Player;
    objective: VirtualObjective;
    nearestEnemy: Player | null;
    defensiveProfile: boolean;
}

interface MoveCandidate {
    direction: Direction;
    score: number;
    objectiveCost: number;
}

interface DoorCandidate {
    direction: Direction;
    objectiveCost: number;
}

interface StationaryCandidate {
    score: number;
    objectiveCost: number;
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

interface TraversalComparisonContext {
    objectiveMode: VirtualObjective['mode'];
    candidateCost: number;
    candidateScore: number;
    stationaryCost: number;
    stationaryScore: number;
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
    const score = scoreMovementOption(scoreContext, currentPosition, objectiveCost);
    return {
        score,
        objectiveCost,
    };
}

function resolveObjectiveCostAtPosition(game: Game, player: Player, objective: VirtualObjective, position: Coordinate): number {
    if (!objective.target) {
        return 0;
    }

    const weightedPathCost = computeWeightedPathCost(game, position, objective.target, {
        excludePlayerId: player.id,
        allowOccupiedTarget: allowsOccupiedObjectiveTarget(objective.mode),
    });
    return weightedPathCost ?? Number.POSITIVE_INFINITY;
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
        objectiveMode,
        candidateCost: moveCandidate.objectiveCost,
        candidateScore: moveCandidate.score,
        stationaryCost: stationaryCandidate.objectiveCost,
        stationaryScore: stationaryCandidate.score,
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
        objectiveMode,
        candidateCost: doorCandidate.objectiveCost,
        candidateScore: stationaryCandidate.score,
        stationaryCost: stationaryCandidate.objectiveCost,
        stationaryScore: stationaryCandidate.score,
    });
    return isWorthwhile ? doorCandidate : null;
}

function buildMoveCandidate(evaluationContext: MoveCandidateEvaluationContext): MoveCandidate {
    const { scoreContext, direction } = evaluationContext;
    const nextPosition = getTargetPosition(scoreContext.player, direction);
    const objectiveCost = resolveObjectiveCostAfterMove(scoreContext.game, scoreContext.player, scoreContext.objective, nextPosition);
    const score = scoreMovementOption(scoreContext, nextPosition, objectiveCost);

    return {
        direction,
        score,
        objectiveCost,
    };
}

function isMoveCandidateBetter(candidate: MoveCandidate, currentBest: MoveCandidate, objectiveMode: VirtualObjective['mode']): boolean {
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

function resolveObjectiveCostAfterMove(game: Game, player: Player, objective: VirtualObjective, nextPosition: Coordinate): number {
    if (!objective.target) {
        return 0;
    }

    const immediateMovementCost = getTileMovementCost(game, nextPosition);
    if (immediateMovementCost < 0) {
        return Number.POSITIVE_INFINITY;
    }

    const weightedPathOptions: WeightedPathCostOptions = {
        allowOccupiedTarget: allowsOccupiedObjectiveTarget(objective.mode),
    };
    const remainingCost = computeWeightedPathCost(game, nextPosition, objective.target, {
        excludePlayerId: player.id,
        allowOccupiedTarget: weightedPathOptions.allowOccupiedTarget,
        openedDoorCoordinate: weightedPathOptions.openedDoorCoordinate,
    });
    if (remainingCost === null) {
        return Number.POSITIVE_INFINITY;
    }

    return immediateMovementCost + remainingCost;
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

function isTraversalCandidateBetterThanStationary(comparisonContext: TraversalComparisonContext): boolean {
    const { objectiveMode, candidateCost, candidateScore, stationaryCost, stationaryScore } = comparisonContext;
    if (shouldPrioritizeObjectivePath(objectiveMode)) {
        if (candidateCost !== stationaryCost) {
            return candidateCost < stationaryCost;
        }

        return candidateScore > stationaryScore;
    }

    if (candidateScore !== stationaryScore) {
        return candidateScore > stationaryScore;
    }

    return candidateCost < stationaryCost;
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

function shouldPrioritizeObjectivePath(mode: VirtualObjective['mode']): boolean {
    return mode === 'return-flag' || mode === 'capture-flag' || mode === 'chase-flag-holder' || mode === 'defensive-intercept';
}

function allowsOccupiedObjectiveTarget(mode: VirtualObjective['mode']): boolean {
    return mode === 'chase-flag-holder' || mode === 'engage-enemy';
}

function scoreMovementOption(scoreContext: MovementScoreContext, nextPosition: Coordinate, objectiveCost: number): number {
    const distanceToObjective = Number.isFinite(objectiveCost) ? objectiveCost : UNREACHABLE_OBJECTIVE_DISTANCE;
    const distanceToEnemy = resolveWeightedEnemyDistance(scoreContext, nextPosition);
    const adjacentEnemies = countAdjacentEnemies(scoreContext.game, scoreContext.player, nextPosition);

    let score = 0;
    score -= distanceToObjective * OBJECTIVE_DISTANCE_WEIGHT;
    score -= getObjectivePriorityPenalty(scoreContext.objective.mode, distanceToObjective);

    if (scoreContext.defensiveProfile && scoreContext.objective.mode !== 'defensive-intercept') {
        score += distanceToEnemy * DEFENSIVE_DISTANCE_WEIGHT;
        score -= adjacentEnemies * DEFENSIVE_ADJACENT_PENALTY;
    } else {
        score -= distanceToEnemy * ENEMY_DISTANCE_PENALTY;
        score += adjacentEnemies * OFFENSIVE_ADJACENT_BONUS;
    }

    if (!scoreContext.player.state.hasFlag && isFlagAt(scoreContext.game, nextPosition)) {
        score += FLAG_CAPTURE_BONUS;
    }

    return score;
}

function resolveWeightedEnemyDistance(scoreContext: MovementScoreContext, nextPosition: Coordinate): number {
    const enemyPosition = scoreContext.nearestEnemy?.state.position;
    if (!enemyPosition) {
        return DEFAULT_ENEMY_DISTANCE;
    }

    const enemyPathCost = computeWeightedPathCost(scoreContext.game, nextPosition, enemyPosition, {
        excludePlayerId: scoreContext.player.id,
        allowOccupiedTarget: true,
    });

    return enemyPathCost ?? DEFAULT_ENEMY_DISTANCE;
}

function getObjectivePriorityPenalty(mode: VirtualObjective['mode'], distanceToObjective: number): number {
    if (mode === 'chase-flag-holder' || mode === 'defensive-intercept') {
        return distanceToObjective * OBJECTIVE_PRIORITY_WEIGHT;
    }

    if (mode === 'return-flag') {
        return distanceToObjective * RETURN_FLAG_WEIGHT;
    }

    return 0;
}
