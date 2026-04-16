import {
    DEFAULT_ENEMY_DISTANCE,
    DEFENSIVE_ADJACENT_PENALTY,
    DEFENSIVE_DISTANCE_WEIGHT,
    ENEMY_DISTANCE_PENALTY,
    FLAG_CAPTURE_BONUS,
    OBJECTIVE_DISTANCE_WEIGHT,
    OBJECTIVE_PRIORITY_WEIGHT,
    OFFENSIVE_ADJACENT_BONUS,
    RETURN_FLAG_WEIGHT,
    UNREACHABLE_OBJECTIVE_DISTANCE,
} from '@app/constants/virtual-player-decision.constants';
import { VirtualObjectiveMode } from '@app/enum/virtual-objective-mode.enum';
import type { MovementScoreContext } from '@app/game/interfaces/virtual-player/virtual-player-decision-scoring.interface';
import type { VirtualObjective } from '@app/game/interfaces/virtual-player/virtual-player-objective.interface';
import { computeWeightedPathCost } from '@app/utils/game/game-virtual-player-path.utils';
import { getTileMovementCost } from '@app/utils/game/game.utils';
import { countAdjacentEnemies, isFlagAt } from '@app/utils/game/virtual-player/virtual-player-objective.utils';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';

interface ObjectiveCostAtPositionContext {
    game: Game;
    player: Player;
    objective: VirtualObjective;
    position: Coordinate;
}

interface ObjectiveCostAfterMoveContext {
    game: Game;
    player: Player;
    objective: VirtualObjective;
    nextPosition: Coordinate;
}

export function shouldPrioritizeObjectivePath(mode: VirtualObjectiveMode): boolean {
    return (
        mode === VirtualObjectiveMode.ReturnFlag ||
        mode === VirtualObjectiveMode.CaptureFlag ||
        mode === VirtualObjectiveMode.ChaseFlagHolder ||
        mode === VirtualObjectiveMode.DefensiveIntercept
    );
}

export function allowsOccupiedObjectiveTarget(mode: VirtualObjectiveMode): boolean {
    return mode === VirtualObjectiveMode.ChaseFlagHolder || mode === VirtualObjectiveMode.EngageEnemy;
}

export function resolveObjectiveCostAtPosition(context: ObjectiveCostAtPositionContext): number {
    if (!context.objective.target) {
        return 0;
    }

    const weightedPathCost = computeWeightedPathCost(context.game, context.position, {
        target: context.objective.target,
        options: {
            excludePlayerId: context.player.id,
            allowOccupiedTarget: allowsOccupiedObjectiveTarget(context.objective.mode),
        },
    });
    return normalizeTraversalCost(weightedPathCost);
}

export function resolveObjectiveCostAfterMove(context: ObjectiveCostAfterMoveContext): number {
    if (!context.objective.target) {
        return 0;
    }

    const immediateMovementCost = getTileMovementCost(context.game, context.nextPosition);
    if (immediateMovementCost < 0) {
        return Number.POSITIVE_INFINITY;
    }

    const remainingCost = computeWeightedPathCost(context.game, context.nextPosition, {
        target: context.objective.target,
        options: {
            excludePlayerId: context.player.id,
            allowOccupiedTarget: allowsOccupiedObjectiveTarget(context.objective.mode),
        },
    });
    const normalizedRemainingCost = normalizeTraversalCost(remainingCost);
    if (!Number.isFinite(normalizedRemainingCost)) {
        return Number.POSITIVE_INFINITY;
    }

    return immediateMovementCost + normalizedRemainingCost;
}

export function scoreMovementOption(scoreContext: MovementScoreContext, nextPosition: Coordinate, objectiveCost: number): number {
    const distanceToObjective = Number.isFinite(objectiveCost) ? objectiveCost : UNREACHABLE_OBJECTIVE_DISTANCE;
    const distanceToEnemy = resolveWeightedEnemyDistance(scoreContext, nextPosition);
    const adjacentEnemies = countAdjacentEnemies(scoreContext.game, scoreContext.player, nextPosition);

    let score = 0;
    score -= distanceToObjective * OBJECTIVE_DISTANCE_WEIGHT;
    score -= getObjectivePriorityPenalty(scoreContext.objective.mode, distanceToObjective);

    if (scoreContext.defensiveProfile && scoreContext.objective.mode !== VirtualObjectiveMode.DefensiveIntercept) {
        score += distanceToEnemy * DEFENSIVE_DISTANCE_WEIGHT;
        score -= adjacentEnemies * DEFENSIVE_ADJACENT_PENALTY;
    } else {
        score -= distanceToEnemy * ENEMY_DISTANCE_PENALTY;
        score += adjacentEnemies * OFFENSIVE_ADJACENT_BONUS;
    }

    const playerState = scoreContext.player.state;
    if (!playerState.hasFlag && isFlagAt(scoreContext.game, nextPosition)) {
        score += FLAG_CAPTURE_BONUS;
    }

    return score;
}

function resolveWeightedEnemyDistance(scoreContext: MovementScoreContext, nextPosition: Coordinate): number {
    const enemyPosition = scoreContext.nearestEnemy?.state.position;
    if (!enemyPosition) {
        return DEFAULT_ENEMY_DISTANCE;
    }

    const enemyPathCost = computeWeightedPathCost(scoreContext.game, nextPosition, {
        target: enemyPosition,
        options: {
            excludePlayerId: scoreContext.player.id,
            allowOccupiedTarget: true,
        },
    });

    return enemyPathCost ?? DEFAULT_ENEMY_DISTANCE;
}

function getObjectivePriorityPenalty(mode: VirtualObjectiveMode, distanceToObjective: number): number {
    if (mode === VirtualObjectiveMode.ChaseFlagHolder || mode === VirtualObjectiveMode.DefensiveIntercept) {
        return distanceToObjective * OBJECTIVE_PRIORITY_WEIGHT;
    }

    if (mode === VirtualObjectiveMode.ReturnFlag) {
        return distanceToObjective * RETURN_FLAG_WEIGHT;
    }

    return 0;
}

function normalizeTraversalCost(pathCost: number | null): number {
    if (pathCost === null) {
        return Number.POSITIVE_INFINITY;
    }

    return pathCost;
}
