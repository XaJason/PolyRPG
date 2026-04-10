import { VirtualObjective, countAdjacentEnemies, isFlagAt } from '@app/services/game/virtual-player/virtual-player-objective.utils';
import { computeWeightedPathCost, getManhattanDistance } from '@app/utils/game/game-virtual-player-path.utils';
import { getTileMovementCost } from '@app/utils/game/game.utils';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';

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

export interface MovementScoreContext {
    game: Game;
    player: Player;
    objective: VirtualObjective;
    nearestEnemy: Player | null;
    defensiveProfile: boolean;
}

export function shouldPrioritizeObjectivePath(mode: VirtualObjective['mode']): boolean {
    return mode === 'return-flag' || mode === 'capture-flag' || mode === 'chase-flag-holder' || mode === 'defensive-intercept';
}

export function allowsOccupiedObjectiveTarget(mode: VirtualObjective['mode']): boolean {
    return mode === 'chase-flag-holder' || mode === 'engage-enemy';
}

export function resolveObjectiveCostAtPosition(game: Game, player: Player, objective: VirtualObjective, position: Coordinate): number {
    if (!objective.target) {
        return 0;
    }

    const weightedPathCost = computeWeightedPathCost(game, position, objective.target, {
        excludePlayerId: player.id,
        allowOccupiedTarget: allowsOccupiedObjectiveTarget(objective.mode),
    });
    return normalizeTraversalCost(weightedPathCost, position, objective.target);
}

export function resolveObjectiveCostAfterMove(game: Game, player: Player, objective: VirtualObjective, nextPosition: Coordinate): number {
    if (!objective.target) {
        return 0;
    }

    const immediateMovementCost = getTileMovementCost(game, nextPosition);
    if (immediateMovementCost < 0) {
        return Number.POSITIVE_INFINITY;
    }

    const remainingCost = computeWeightedPathCost(game, nextPosition, objective.target, {
        excludePlayerId: player.id,
        allowOccupiedTarget: allowsOccupiedObjectiveTarget(objective.mode),
    });
    const normalizedRemainingCost = normalizeTraversalCost(remainingCost, nextPosition, objective.target);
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

function normalizeTraversalCost(pathCost: number | null, from: Coordinate, target: Coordinate): number {
    if (pathCost === null) {
        return Number.POSITIVE_INFINITY;
    }

    const manhattanDistance = getManhattanDistance(from, target);
    return Math.max(pathCost, manhattanDistance);
}
