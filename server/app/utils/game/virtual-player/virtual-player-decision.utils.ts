import {
    resolveDefensiveDoorClosureDirection,
    resolveSanctuaryApproachDirection,
    resolveSanctuaryCommand,
    selectAttackDirection,
    selectAttackDirectionForTarget,
} from '@app/services/game/virtual-player/virtual-player-action-selection.utils';
import {
    VirtualObjective,
    findEnemyFlagHolder,
    findNearestEnemy,
    resolveVirtualObjective,
} from '@app/services/game/virtual-player/virtual-player-objective.utils';
import { getTargetPosition } from '@app/utils/game/game-movement.utils';
import {
    computeWeightedPathCost,
    findNearestFreeCoordinate,
    findNextDirectionTowards,
    listMovableDirections,
} from '@app/utils/game/game-virtual-player-path.utils';
import { resolveTraversalAction } from '@app/utils/game/virtual-player/virtual-player-decision-traversal.utils';
import { Direction } from '@common/enum/direction.enum';
import { GameStyle } from '@common/enum/game-style.enum';
import { GameType } from '@common/enum/game-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { VirtualAction } from '@common/interface/virtual-player-action.interface';

export function selectVirtualCommand(game: Game, player: Player): VirtualAction {
    if (!player.state.position) {
        return { type: 'end-turn' };
    }

    if (game.gameMap.gameType !== GameType.Ctf) {
        return selectNonCtfCommand(game, player);
    }

    const objective = resolveVirtualObjective(game, player);
    if (player.specs.style === GameStyle.Offensive) {
        return selectOffensiveCommand(game, player, objective);
    }

    return selectDefensiveCommand(game, player, objective);
}

function selectNonCtfCommand(game: Game, player: Player): VirtualAction {
    return player.specs.style === GameStyle.Offensive ? selectNonCtfOffensiveCommand(game, player) : selectNonCtfDefensiveCommand(game, player);
}

function selectNonCtfOffensiveCommand(game: Game, player: Player): VirtualAction {
    const attackDirection = selectAttackDirection(game, player);
    if (attackDirection !== null) {
        return { type: 'attack', direction: attackDirection };
    }

    const chaseDirection = resolveChaseMoveDirection(game, player);
    if (chaseDirection !== null) {
        return { type: 'move', direction: chaseDirection };
    }

    return { type: 'end-turn' };
}

function selectNonCtfDefensiveCommand(game: Game, player: Player): VirtualAction {
    if (!player.state.position) {
        return { type: 'end-turn' };
    }

    const sanctuaryAction = resolveSanctuaryCommand(game, player);
    if (sanctuaryAction) {
        return sanctuaryAction;
    }

    const sanctuaryApproachDirection = resolveSanctuaryApproachDirection(game, player);
    if (sanctuaryApproachDirection !== null) {
        return { type: 'move', direction: sanctuaryApproachDirection };
    }

    const defensiveDoorDirection = resolveDefensiveDoorClosureDirection(game, player);
    if (defensiveDoorDirection !== null) {
        return { type: 'door', direction: defensiveDoorDirection };
    }

    const fallbackMoveDirection = resolveNonCtfDefensiveFallbackMove(game, player);
    if (fallbackMoveDirection !== null) {
        return { type: 'move', direction: fallbackMoveDirection };
    }

    return { type: 'end-turn' };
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

export function resolveNonCtfDefensiveFallbackTarget(game: Game, player: Player): Coordinate | null {
    const startingPoint = player.state.startingPoint;
    if (!startingPoint) {
        return null;
    }

    const furthestDestination = resolveFurthestTileFromStartingPoint(game, startingPoint);
    if (!furthestDestination) {
        return null;
    }

    return findNearestFreeCoordinate(game, furthestDestination, player.id);
}

function resolveFurthestTileFromStartingPoint(game: Game, startingPoint: Coordinate): Coordinate | null {
    const pathingGame = buildPathingGameWithoutPlayers(game);
    let bestTarget: Coordinate | null = null;
    let bestDistance = -1;

    for (let x = 0; x < pathingGame.gameMap.tiles.length; x++) {
        const row = pathingGame.gameMap.tiles[x];
        for (let y = 0; y < row.length; y++) {
            const candidate = { x, y };
            const candidateDistance = computeWeightedPathCost(pathingGame, startingPoint, candidate);
            if (candidateDistance === null) {
                continue;
            }

            if (candidateDistance > bestDistance || (candidateDistance === bestDistance && isPreferredFurthestTarget(candidate, bestTarget))) {
                bestTarget = candidate;
                bestDistance = candidateDistance;
            }
        }
    }

    return bestTarget;
}

function buildPathingGameWithoutPlayers(game: Game): Game {
    return {
        ...game,
        players: [],
    };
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
    const prioritizedAttack = resolvePrioritizedOffensiveAttack(game, player, objective);

    const traversalAction = resolveTraversalAction({ game, player, objective, defensiveProfile: false });
    if (traversalAction) {
        return traversalAction;
    }

    if (prioritizedAttack !== null) {
        return { type: 'attack', direction: prioritizedAttack };
    }

    const sanctuaryAction = resolveSanctuaryCommand(game, player);
    if (sanctuaryAction) {
        return sanctuaryAction;
    }

    return { type: 'end-turn' };
}

function resolvePrioritizedOffensiveAttack(game: Game, player: Player, objective: VirtualObjective): Direction | null {
    if (player.state.remainingActions <= 0) {
        return null;
    }

    if (objective.mode === 'chase-flag-holder') {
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

    if (objective.mode === 'return-flag' && player.state.remainingActions > 0 && attackDirection !== null) {
        return { type: 'attack', direction: attackDirection };
    }

    const sanctuaryAction = resolveSanctuaryCommand(game, player);
    if (sanctuaryAction) {
        return sanctuaryAction;
    }

    return resolveAttackFallback(player, attackDirection);
}

function resolveDefensiveHoldPositionAction(player: Player, objective: VirtualObjective, attackDirection: Direction | null): VirtualAction | null {
    if (objective.mode !== 'defensive-intercept' || !objective.shouldHoldPosition) {
        return null;
    }

    if (player.state.remainingActions > 0 && attackDirection !== null) {
        return { type: 'attack', direction: attackDirection };
    }

    return { type: 'end-turn' };
}

function resolveAttackFallback(player: Player, attackDirection: Direction | null): VirtualAction {
    if (player.state.remainingActions > 0 && attackDirection !== null) {
        return { type: 'attack', direction: attackDirection };
    }
    return { type: 'end-turn' };
}
