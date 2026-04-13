import { VirtualActionType } from '@app/enum/virtual-action-type.enum';
import { VirtualObjectiveMode } from '@app/enum/virtual-objective-mode.enum';
import { VirtualAction } from '@app/game/interfaces/virtual-player-action.interface';
import type { VirtualObjective } from '@app/game/interfaces/virtual-player/virtual-player-objective.interface';
import { getTargetPosition } from '@app/utils/game/game-movement.utils';
import {
    buildPathingGameWithoutPlayers,
    computeWeightedPathCost,
    findNextDirectionTowards,
    listMovableDirections,
} from '@app/utils/game/game-virtual-player-path.utils';
import { isTerrainTileFree } from '@app/utils/game/game.utils';
import {
    isDoorToggleCandidate,
    resolveDefensiveDoorClosureDirection,
    resolveSanctuaryApproachDirection,
    resolveSanctuaryCommand,
    selectAttackDirection,
    selectAttackDirectionForTarget,
} from '@app/utils/game/virtual-player/virtual-player-action-selection.utils';
import { resolveTraversalAction } from '@app/utils/game/virtual-player/virtual-player-decision-traversal.utils';
import {
    findEnemyFlagHolder,
    findNearestEnemy,
    isEnemyPlayer,
    resolveVirtualObjective,
} from '@app/utils/game/virtual-player/virtual-player-objective.utils';
import { isAggressiveVirtualPlayer } from '@app/utils/game/virtual-player/virtual-player-type.utils';
import { Direction } from '@common/enum/direction.enum';
import { GameType } from '@common/enum/game-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';

export function selectVirtualCommand(game: Game, player: Player): VirtualAction {
    if (!player.state.position) {
        return { type: VirtualActionType.EndTurn };
    }

    if (game.gameMap.gameType !== GameType.Ctf) {
        return selectNonCtfCommand(game, player);
    }

    const objective = resolveVirtualObjective(game, player);
    if (isAggressiveVirtualPlayer(player)) {
        return selectOffensiveCommand(game, player, objective);
    }

    return selectDefensiveCommand(game, player, objective);
}

function selectNonCtfCommand(game: Game, player: Player): VirtualAction {
    return isAggressiveVirtualPlayer(player) ? selectNonCtfOffensiveCommand(game, player) : selectNonCtfDefensiveCommand(game, player);
}

function selectNonCtfOffensiveCommand(game: Game, player: Player): VirtualAction {
    const attackDirection = selectAttackDirection(game, player);
    if (attackDirection !== null) {
        return { type: VirtualActionType.Attack, direction: attackDirection };
    }

    const chaseDirection = resolveChaseMoveDirection(game, player);
    if (chaseDirection !== null) {
        return { type: VirtualActionType.Move, direction: chaseDirection };
    }

    return { type: VirtualActionType.EndTurn };
}

function selectNonCtfDefensiveCommand(game: Game, player: Player): VirtualAction {
    if (!player.state.position) {
        return { type: VirtualActionType.EndTurn };
    }

    const sanctuaryAction = resolveSanctuaryCommand(game, player);
    if (sanctuaryAction) {
        return sanctuaryAction;
    }

    const sanctuaryApproachDirection = resolveSanctuaryApproachDirection(game, player);
    if (sanctuaryApproachDirection !== null) {
        const movableDirections = listMovableDirections(game, player);
        if (movableDirections.includes(sanctuaryApproachDirection)) {
            return { type: VirtualActionType.Move, direction: sanctuaryApproachDirection };
        }

        const sanctuaryDoorPosition = getTargetPosition(player, sanctuaryApproachDirection);
        const canOpenSanctuaryDoor = player.state.remainingActions > 0 && isDoorToggleCandidate(game, player, sanctuaryDoorPosition);
        if (canOpenSanctuaryDoor) {
            return { type: VirtualActionType.Door, direction: sanctuaryApproachDirection };
        }
    }

    const defensiveDoorDirection = resolveDefensiveDoorClosureDirection(game, player);
    if (defensiveDoorDirection !== null) {
        return { type: VirtualActionType.Door, direction: defensiveDoorDirection };
    }

    const fallbackMoveDirection = resolveNonCtfDefensiveFallbackMove(game, player);
    if (fallbackMoveDirection !== null) {
        return { type: VirtualActionType.Move, direction: fallbackMoveDirection };
    }

    return { type: VirtualActionType.EndTurn };
}

function resolveNonCtfDefensiveFallbackMove(game: Game, player: Player): Direction | null {
    const currentPosition = player.state.position;
    if (!currentPosition || player.state.remainingMoves <= 0) {
        return null;
    }

    const target = resolveNonCtfDefensiveFallbackTarget(game, player);
    if (!target || isSameCoordinate(currentPosition, target)) {
        return null;
    }

    const moveDirection = findNextDirectionTowards(game, player, target);
    if (moveDirection === null) {
        return null;
    }

    return listMovableDirections(game, player).includes(moveDirection) ? moveDirection : null;
}

interface DefensiveFallbackSelectionContext {
    game: Game;
    pathingGame: Game;
    currentPosition: Coordinate;
    startingPoint: Coordinate;
    playerId: string;
}

interface DefensiveFallbackTargetCandidate {
    coordinate: Coordinate;
    distanceFromSpawn: number;
    distanceFromCurrent: number;
}

export function resolveNonCtfDefensiveFallbackTarget(game: Game, player: Player): Coordinate | null {
    const startingPoint = player.state.startingPoint;
    const currentPosition = player.state.position;
    if (!startingPoint || !currentPosition) {
        return null;
    }

    const selectionContext: DefensiveFallbackSelectionContext = {
        game,
        pathingGame: buildPathingGameWithoutPlayers(game),
        currentPosition,
        startingPoint,
        playerId: player.id,
    };

    return resolveFurthestReachableFreeTile(selectionContext)?.coordinate ?? null;
}

function resolveFurthestReachableFreeTile(selectionContext: DefensiveFallbackSelectionContext): DefensiveFallbackTargetCandidate | null {
    let bestCandidate: DefensiveFallbackTargetCandidate | null = null;

    for (let x = 0; x < selectionContext.pathingGame.gameMap.tiles.length; x++) {
        const row = selectionContext.pathingGame.gameMap.tiles[x];
        for (let y = 0; y < row.length; y++) {
            const candidate = buildDefensiveFallbackTargetCandidate(selectionContext, { x, y });
            if (!candidate) {
                continue;
            }

            if (!bestCandidate || isDefensiveFallbackCandidateBetter(candidate, bestCandidate)) {
                bestCandidate = candidate;
            }
        }
    }

    return bestCandidate;
}

function buildDefensiveFallbackTargetCandidate(
    selectionContext: DefensiveFallbackSelectionContext,
    coordinate: Coordinate,
): DefensiveFallbackTargetCandidate | null {
    const isTileFree = isTerrainTileFree(coordinate, {
        game: selectionContext.game,
        players: selectionContext.game.players,
        excludePlayerId: selectionContext.playerId,
    });
    if (!isTileFree) {
        return null;
    }

    const distanceFromSpawn = computeWeightedPathCost(selectionContext.pathingGame, selectionContext.startingPoint, coordinate);
    if (distanceFromSpawn === null) {
        return null;
    }

    const distanceFromCurrent = computeWeightedPathCost(selectionContext.game, selectionContext.currentPosition, coordinate, {
        excludePlayerId: selectionContext.playerId,
    });
    if (distanceFromCurrent === null) {
        return null;
    }

    return {
        coordinate,
        distanceFromSpawn,
        distanceFromCurrent,
    };
}

function isDefensiveFallbackCandidateBetter(candidate: DefensiveFallbackTargetCandidate, currentBest: DefensiveFallbackTargetCandidate): boolean {
    if (candidate.distanceFromSpawn !== currentBest.distanceFromSpawn) {
        return candidate.distanceFromSpawn > currentBest.distanceFromSpawn;
    }

    if (candidate.distanceFromCurrent !== currentBest.distanceFromCurrent) {
        return candidate.distanceFromCurrent < currentBest.distanceFromCurrent;
    }

    return isPreferredFurthestTarget(candidate.coordinate, currentBest.coordinate);
}

function isPreferredFurthestTarget(candidate: Coordinate, currentBest: Coordinate | null): boolean {
    if (!currentBest) {
        return true;
    }

    return candidate.x === currentBest.x ? candidate.y < currentBest.y : candidate.x < currentBest.x;
}

function isSameCoordinate(first: Coordinate, second: Coordinate): boolean {
    return first.x === second.x && first.y === second.y;
}

function resolveChaseMoveDirection(game: Game, player: Player): Direction | null {
    const nearestEnemy = findNearestEnemy(game, player);
    const enemyPosition = nearestEnemy?.state.position;
    if (!enemyPosition) {
        return null;
    }

    const currentPosition = player.state.position;
    if (!currentPosition) {
        return null;
    }

    const currentCost = computeWeightedPathCost(game, currentPosition, enemyPosition);
    if (currentCost === null) {
        return null;
    }

    const chaseDirection = findNextDirectionTowards(game, player, enemyPosition, true);
    if (chaseDirection === null) {
        return null;
    }

    const movableDirections = listMovableDirections(game, player);
    if (!movableDirections.includes(chaseDirection)) {
        return null;
    }

    // Validate move makes progress or reaches enemy
    const context = { game, player, chaseDirection, currentCost, enemyPosition, movableDirections };
    return validateChaseMoveProgress(context);
}

interface ChaseMoveContext {
    game: Game;
    player: Player;
    chaseDirection: Direction;
    currentCost: number;
    enemyPosition: Coordinate;
    movableDirections: Direction[];
}

function validateChaseMoveProgress(context: ChaseMoveContext): Direction | null {
    const { game, player, chaseDirection, currentCost, enemyPosition, movableDirections } = context;
    const nextPosition = getTargetPosition(player, chaseDirection);
    const nextCost = computeWeightedPathCost(game, nextPosition, enemyPosition);

    // Move is good if it reduces cost or reaches adjacent position
    if (nextCost !== null && nextCost < currentCost) {
        return chaseDirection;
    }

    // Reached adjacent enemy - ready to attack next turn
    if (nextCost === 0) {
        return chaseDirection;
    }

    // Try to avoid pointless reversals; find alternative progress if available
    if (nextCost !== null && nextCost <= currentCost + 1) {
        const progressContext = { game, player, currentCost, target: enemyPosition };
        const progressDirections = findProgressDirections(progressContext, movableDirections);
        if (progressDirections.length > 0) {
            return progressDirections[0];
        }
        return chaseDirection;
    }

    // No progress possible; end turn
    return null;
}

interface ProgressContext {
    game: Game;
    player: Player;
    currentCost: number;
    target: Coordinate;
}

function findProgressDirections(context: ProgressContext, movableDirections: Direction[]): Direction[] {
    const { game, player, currentCost, target } = context;
    const progressDirections: Direction[] = [];
    for (const dir of movableDirections) {
        const testPos = getTargetPosition(player, dir);
        const testCost = computeWeightedPathCost(game, testPos, target);
        if (testCost !== null && testCost < currentCost) {
            progressDirections.push(dir);
        }
    }
    return progressDirections;
}

function selectOffensiveCommand(game: Game, player: Player, objective: VirtualObjective): VirtualAction {
    const prioritizedAttack = shouldPrioritizeFlagObjectiveWithoutCombat(game, player, objective)
        ? null
        : resolvePrioritizedOffensiveAttack(game, player, objective);

    const traversalAction = resolveTraversalAction({ game, player, objective, defensiveProfile: false });
    if (traversalAction) {
        return traversalAction;
    }

    if (prioritizedAttack !== null) {
        return { type: VirtualActionType.Attack, direction: prioritizedAttack };
    }

    const sanctuaryAction = resolveSanctuaryCommand(game, player);
    if (sanctuaryAction) {
        return sanctuaryAction;
    }

    return { type: VirtualActionType.EndTurn };
}

function resolvePrioritizedOffensiveAttack(game: Game, player: Player, objective: VirtualObjective): Direction | null {
    if (player.state.remainingActions <= 0) {
        return null;
    }

    if (objective.mode === VirtualObjectiveMode.ChaseFlagHolder) {
        const enemyFlagHolder = findEnemyFlagHolder(game, player);
        if (!enemyFlagHolder) {
            return null;
        }

        return selectAttackDirectionForTarget(game, player, enemyFlagHolder.id);
    }

    return selectAttackDirection(game, player);
}

function selectDefensiveCommand(game: Game, player: Player, objective: VirtualObjective): VirtualAction {
    const attackDirection = selectAttackDirection(game, player);
    const holdPositionAction = resolveDefensiveHoldPositionAction(player, objective, attackDirection);
    if (holdPositionAction) return holdPositionAction;

    const traversalAction = resolveTraversalAction({ game, player, objective, defensiveProfile: true });
    if (traversalAction) {
        return traversalAction;
    }

    const sanctuaryAction = resolveSanctuaryCommand(game, player);
    if (sanctuaryAction) {
        return sanctuaryAction;
    }

    return resolveAttackFallback(game, player, attackDirection, objective);
}

function resolveDefensiveHoldPositionAction(player: Player, objective: VirtualObjective, attackDirection: Direction | null): VirtualAction | null {
    if (objective.mode !== VirtualObjectiveMode.DefensiveIntercept || !objective.shouldHoldPosition) {
        return null;
    }

    if (player.state.remainingActions > 0 && attackDirection !== null) {
        return { type: VirtualActionType.Attack, direction: attackDirection };
    }

    return { type: VirtualActionType.EndTurn };
}

function resolveAttackFallback(game: Game, player: Player, attackDirection: Direction | null, objective: VirtualObjective): VirtualAction {
    if (shouldPrioritizeFlagObjectiveWithoutCombat(game, player, objective)) {
        return { type: VirtualActionType.EndTurn };
    }

    if (player.state.remainingActions > 0 && attackDirection !== null) {
        return { type: VirtualActionType.Attack, direction: attackDirection };
    }
    return { type: VirtualActionType.EndTurn };
}

function shouldPrioritizeFlagObjectiveWithoutCombat(game: Game, player: Player, objective: VirtualObjective): boolean {
    if (objective.mode === VirtualObjectiveMode.CaptureFlag) return true;
    if (objective.mode !== VirtualObjectiveMode.ReturnFlag) return false;
    return !isReturnBlockedByEnemyOnStartingPoint(game, player);
}

function isReturnBlockedByEnemyOnStartingPoint(game: Game, player: Player): boolean {
    if (!player.state.hasFlag || !player.state.startingPoint) return false;
    const startingPoint = player.state.startingPoint;
    return game.players.some((candidate) => {
        const candidatePosition = candidate.state.position;
        return isEnemyPlayer(game, player, candidate) && !!candidatePosition && isSameCoordinate(candidatePosition, startingPoint);
    });
}
