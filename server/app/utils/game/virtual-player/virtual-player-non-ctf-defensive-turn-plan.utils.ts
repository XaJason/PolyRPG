import { VIRTUAL_PLAYER_MOVEMENT_OSCILLATION_HISTORY_LENGTH } from '@app/constants/virtual-player.constants';
import { VirtualActionType } from '@app/enum/virtual-action-type.enum';
import { VirtualAction } from '@app/game/interfaces/virtual-player-action.interface';
import type { VirtualObjective } from '@app/game/interfaces/virtual-player/virtual-player-objective.interface';
import type { VirtualTurnPlan } from '@app/game/interfaces/virtual-player/virtual-player-turn-plan.interface';
import { computeReachableTiles } from '@app/utils/game/game-movement-reachability.utils';
import { getTargetPosition } from '@app/utils/game/game-movement.utils';
import { computeWeightedPathCost, findNextDirectionTowards } from '@app/utils/game/game-virtual-player-path.utils';
import { getTileMovementCost } from '@app/utils/game/game.utils';
import { resolveDefensiveDoorClosureDirection } from '@app/utils/game/virtual-player/virtual-player-action-selection.utils';
import { isEnemyPlayer, resolveVirtualObjective } from '@app/utils/game/virtual-player/virtual-player-objective.utils';
import { areCoordinatesEqual, isTwoTileOscillation, resolveNextPosition } from '@app/utils/game/virtual-player/virtual-player-turn-cycle.utils';
import { ACTIONABLE_DIRECTIONS } from '@common/common.constants';
import { Direction } from '@common/enum/direction.enum';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { SanctuaryInteractionMode } from '@common/enum/sanctuary-interaction-mode.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';

interface EnemySource {
    id: string;
    position: Coordinate;
}

interface FleeTargetSelection {
    bestCoordinate: Coordinate;
    bestThreat: number;
    currentThreat: number;
}

interface FleeStep {
    direction: Direction;
    nextPosition: Coordinate;
    movementCost: number;
}

interface BestReachableFleeTargetContext {
    game: Game;
    enemySources: EnemySource[];
    currentPosition: Coordinate;
    currentThreat: number;
    reachableCoordinates: Coordinate[];
}

interface FleeMovementContext {
    game: Game;
    projectedPlayer: Player;
    commands: VirtualAction[];
    visitedPositions: Coordinate[];
}

interface FleeStepContext {
    game: Game;
    projectedPlayer: Player;
    bestCoordinate: Coordinate;
    visitedPositions: Coordinate[];
}

interface ApplyFleeStepContext {
    projectedPlayer: Player;
    commands: VirtualAction[];
    visitedPositions: Coordinate[];
    fleeStep: FleeStep;
}

export function buildNonCtfDefensiveTurnPlan(game: Game, player: Player): VirtualTurnPlan {
    const objective = resolveVirtualObjective(game, player);
    if (!player.state.position) {
        return buildTurnPlan(objective, player.state.position, [{ type: VirtualActionType.EndTurn }]);
    }

    const projectedPlayer = createProjectedPlayer(player);
    const commands: VirtualAction[] = [];
    const visitedPositions: Coordinate[] = [cloneCoordinate(player.state.position) as Coordinate];

    const healingAction = resolveAdjacentHealingShrineAction(game, projectedPlayer);
    if (healingAction) {
        commands.push(healingAction);
        projectedPlayer.state.remainingActions = Math.max(0, projectedPlayer.state.remainingActions - 1);
    }

    appendFleeMovementCommands({
        game,
        projectedPlayer,
        commands,
        visitedPositions,
    });

    const defensiveDoorDirection = resolveDefensiveDoorClosureDirection(game, projectedPlayer);
    if (defensiveDoorDirection !== null) {
        commands.push({ type: VirtualActionType.Door, direction: defensiveDoorDirection });
    }

    commands.push({ type: VirtualActionType.EndTurn });

    return buildTurnPlan(objective, player.state.position, commands);
}

function appendFleeMovementCommands(context: FleeMovementContext): void {
    const { game, projectedPlayer, commands, visitedPositions } = context;
    const gameMap = game.gameMap;
    const mapTiles = gameMap.tiles;
    const maxSteps = mapTiles.length * (mapTiles[0]?.length ?? 0);
    for (let stepCount = 0; stepCount < maxSteps; stepCount++) {
        if (!canContinueFleeLoop(projectedPlayer)) {
            return;
        }

        const targetSelection = resolveBestFleeTarget(game, projectedPlayer);
        if (!isStrictlyBetterFleeTarget(targetSelection)) {
            return;
        }

        const fleeStep = resolveFleeStepForTarget(context, targetSelection.bestCoordinate);
        if (!fleeStep) {
            return;
        }

        applyFleeStep({ projectedPlayer, commands, visitedPositions, fleeStep });

        if (isTwoTileOscillation(visitedPositions, VIRTUAL_PLAYER_MOVEMENT_OSCILLATION_HISTORY_LENGTH)) {
            return;
        }
    }
}

function resolveFleeStepForTarget(context: FleeMovementContext, bestCoordinate: Coordinate): FleeStep | null {
    return resolveFleeStep({
        game: context.game,
        projectedPlayer: context.projectedPlayer,
        bestCoordinate,
        visitedPositions: context.visitedPositions,
    });
}

function canContinueFleeLoop(player: Player): boolean {
    return player.state.remainingMoves > 0 && !!player.state.position;
}

function isStrictlyBetterFleeTarget(targetSelection: FleeTargetSelection | null): targetSelection is FleeTargetSelection {
    return !!targetSelection && targetSelection.bestThreat > targetSelection.currentThreat;
}

function resolveFleeStep(context: FleeStepContext): FleeStep | null {
    const { game, projectedPlayer, bestCoordinate, visitedPositions } = context;
    const nextDirection = findNextDirectionTowards(game, projectedPlayer, { target: bestCoordinate });
    if (nextDirection === null || !projectedPlayer.state.position) {
        return null;
    }

    const nextPosition = resolveNextPosition(projectedPlayer.state.position, nextDirection);
    if (isVisitedPosition(visitedPositions, nextPosition)) {
        return null;
    }

    const movementCost = getTileMovementCost(game, nextPosition);
    if (movementCost < 0 || movementCost > projectedPlayer.state.remainingMoves) {
        return null;
    }

    return {
        direction: nextDirection,
        nextPosition,
        movementCost,
    };
}

function applyFleeStep(context: ApplyFleeStepContext): void {
    const { projectedPlayer, commands, visitedPositions, fleeStep } = context;
    commands.push({ type: VirtualActionType.Move, direction: fleeStep.direction });
    projectedPlayer.state.position = fleeStep.nextPosition;
    projectedPlayer.state.remainingMoves -= fleeStep.movementCost;
    visitedPositions.push(cloneCoordinate(fleeStep.nextPosition) as Coordinate);
}

function resolveBestFleeTarget(game: Game, player: Player): FleeTargetSelection | null {
    const currentPosition = player.state.position;
    if (!currentPosition) {
        return null;
    }

    const enemySources = collectEnemySources(game, player);
    if (enemySources.length === 0) {
        return null;
    }

    const currentThreat = resolveThreatValue(game, currentPosition, enemySources);
    const reachableCoordinates = computeReachableTiles(game, player);
    return resolveBestReachableFleeTarget({
        game,
        enemySources,
        currentPosition,
        currentThreat,
        reachableCoordinates,
    });
}

function resolveBestReachableFleeTarget(context: BestReachableFleeTargetContext): FleeTargetSelection {
    const { game, enemySources, currentPosition, currentThreat, reachableCoordinates } = context;
    let bestCoordinate = currentPosition;
    let bestThreat = currentThreat;

    for (const reachableCoordinate of reachableCoordinates) {
        const candidateThreat = resolveThreatValue(game, reachableCoordinate, enemySources);
        if (candidateThreat > bestThreat) {
            bestThreat = candidateThreat;
            bestCoordinate = reachableCoordinate;
            continue;
        }

        if (
            candidateThreat === bestThreat &&
            !areCoordinatesEqual(bestCoordinate, currentPosition) &&
            isPreferredCoordinate(reachableCoordinate, bestCoordinate)
        ) {
            bestCoordinate = reachableCoordinate;
        }
    }

    return {
        bestCoordinate,
        bestThreat,
        currentThreat,
    };
}

function collectEnemySources(game: Game, player: Player): EnemySource[] {
    const enemySources: EnemySource[] = [];

    for (const candidate of game.players) {
        const enemyPosition = candidate.state.position;
        if (!enemyPosition || !isEnemyPlayer(game, player, candidate)) {
            continue;
        }

        enemySources.push({
            id: candidate.id,
            position: enemyPosition,
        });
    }

    return enemySources;
}

function resolveThreatValue(game: Game, coordinate: Coordinate, enemySources: EnemySource[]): number {
    let nearestEnemyCost = Number.POSITIVE_INFINITY;

    for (const enemySource of enemySources) {
        const enemyPathCost = computeWeightedPathCost(game, enemySource.position, {
            target: coordinate,
            options: {
                excludePlayerId: enemySource.id,
                allowOccupiedTarget: true,
            },
        });
        if (enemyPathCost === null) {
            continue;
        }

        if (enemyPathCost < nearestEnemyCost) {
            nearestEnemyCost = enemyPathCost;
        }
    }

    return nearestEnemyCost;
}

function resolveAdjacentHealingShrineAction(game: Game, player: Player): Extract<VirtualAction, { type: VirtualActionType.Sanctuary }> | null {
    if (!player.state.position || player.state.remainingActions <= 0 || player.state.remainingHealth >= player.specs.health) {
        return null;
    }

    const gameMap = game.gameMap;
    const mapTiles = gameMap.tiles;
    for (const direction of ACTIONABLE_DIRECTIONS) {
        const targetPosition = getTargetPosition(player, direction);
        const targetRow = mapTiles[targetPosition.x];
        const targetTile = targetRow?.[targetPosition.y];
        if (targetTile?.object?.type !== MapObjectType.HealthSanctuary || targetTile.object.cooldown > 0) {
            continue;
        }

        return {
            type: VirtualActionType.Sanctuary,
            direction,
            mode: SanctuaryInteractionMode.Normal,
        };
    }

    return null;
}

function isVisitedPosition(visitedPositions: Coordinate[], candidate: Coordinate): boolean {
    return visitedPositions.some((visitedPosition) => areCoordinatesEqual(visitedPosition, candidate));
}

function isPreferredCoordinate(candidate: Coordinate, current: Coordinate): boolean {
    return candidate.x === current.x ? candidate.y < current.y : candidate.x < current.x;
}

function createProjectedPlayer(player: Player): Player {
    return {
        ...player,
        state: {
            ...player.state,
            position: cloneCoordinate(player.state.position),
        },
    };
}

function buildTurnPlan(objective: VirtualObjective, expectedPosition: Coordinate | null | undefined, commands: VirtualAction[]): VirtualTurnPlan {
    return {
        objective: cloneObjective(objective),
        commands,
        nextCommandIndex: 0,
        expectedPosition: cloneCoordinate(expectedPosition),
    };
}

function cloneObjective(objective: VirtualObjective): VirtualObjective {
    return {
        ...objective,
        target: cloneCoordinate(objective.target),
    };
}

function cloneCoordinate(coordinate: Coordinate | null | undefined): Coordinate | null {
    if (!coordinate) {
        return null;
    }

    return {
        x: coordinate.x,
        y: coordinate.y,
    };
}
