import {
    resolveSanctuaryCommand,
    selectAttackDirection,
    selectAttackDirectionForTarget,
} from '@app/services/game/virtual-player/virtual-player-action-selection.utils';
import {
    VirtualObjective,
    countAdjacentEnemies,
    findEnemyFlagHolder,
    findNearestEnemy,
    isEnemyPlayer,
    resolveVirtualObjective,
} from '@app/services/game/virtual-player/virtual-player-objective.utils';
import { getTargetPosition } from '@app/utils/game/game-movement.utils';
import { findNextDirectionTowards, getManhattanDistance, listMovableDirections } from '@app/utils/game/game-virtual-player-path.utils';
import { resolveTraversalAction } from '@app/utils/game/virtual-player/virtual-player-decision-traversal.utils';
import { Direction } from '@common/enum/direction.enum';
import { GameStyle } from '@common/enum/game-style.enum';
import { GameType } from '@common/enum/game-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { VirtualAction } from '@common/interface/virtual-player-action.interface';

interface TraversalAndSanctuaryContext {
    game: Game;
    player: Player;
    objective: VirtualObjective;
    defensiveProfile: boolean;
    traversalFirst: boolean;
}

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
    const currentPosition = player.state.position;
    if (!currentPosition) {
        return { type: 'end-turn' };
    }

    const hasAdjacentEnemy = countAdjacentEnemies(game, player, currentPosition) > 0;
    if (hasAdjacentEnemy) {
        const escapeDirection = resolveDefensiveEscapeDirection(game, player);
        if (escapeDirection !== null) {
            return { type: 'move', direction: escapeDirection };
        }

        const attackDirection = selectAttackDirection(game, player);
        if (attackDirection !== null) {
            return { type: 'attack', direction: attackDirection };
        }

        return { type: 'end-turn' };
    }

    const chaseDirection = resolveChaseMoveDirection(game, player);
    if (chaseDirection !== null) {
        return { type: 'move', direction: chaseDirection };
    }

    return { type: 'end-turn' };
}

function resolveChaseMoveDirection(game: Game, player: Player): Direction | null {
    const nearestEnemy = findNearestEnemy(game, player);
    const enemyPosition = nearestEnemy?.state.position;
    if (!enemyPosition) {
        return null;
    }

    const chaseDirection = findNextDirectionTowards(game, player, enemyPosition, true);
    if (chaseDirection === null) {
        return null;
    }

    const movableDirections = listMovableDirections(game, player);
    return movableDirections.includes(chaseDirection) ? chaseDirection : null;
}

function resolveDefensiveEscapeDirection(game: Game, player: Player): Direction | null {
    const currentPosition = player.state.position;
    if (!currentPosition) {
        return null;
    }

    const movableDirections = listMovableDirections(game, player);
    if (movableDirections.length === 0) {
        return null;
    }

    const currentNearestEnemyDistance = resolveNearestEnemyDistance(game, player, currentPosition);
    if (currentNearestEnemyDistance === null) {
        return null;
    }

    let bestDirection: Direction | null = null;
    let bestNearestEnemyDistance = currentNearestEnemyDistance;

    for (const direction of movableDirections) {
        const candidatePosition = getTargetPosition(player, direction);
        const candidateNearestEnemyDistance = resolveNearestEnemyDistance(game, player, candidatePosition);
        if (candidateNearestEnemyDistance === null || candidateNearestEnemyDistance <= bestNearestEnemyDistance) {
            continue;
        }

        bestDirection = direction;
        bestNearestEnemyDistance = candidateNearestEnemyDistance;
    }

    return bestDirection;
}

function resolveNearestEnemyDistance(game: Game, player: Player, position: Coordinate): number | null {
    let nearestEnemyDistance: number | null = null;

    for (const candidate of game.players) {
        const enemyPosition = candidate.state.position;
        if (!enemyPosition || !isEnemyPlayer(game, player, candidate)) {
            continue;
        }

        const distance = getManhattanDistance(position, enemyPosition);
        if (nearestEnemyDistance === null || distance < nearestEnemyDistance) {
            nearestEnemyDistance = distance;
        }
    }

    return nearestEnemyDistance;
}

function selectOffensiveCommand(game: Game, player: Player, objective: VirtualObjective): VirtualAction {
    const shouldPrioritizeFlagObjective = isFlagObjectiveMode(objective.mode);
    const prioritizedAttack = shouldPrioritizeFlagObjective ? null : resolvePrioritizedOffensiveAttack(game, player, objective);

    const traversalAndSanctuaryAction = resolveTraversalAndSanctuaryAction({
        game,
        player,
        objective,
        defensiveProfile: false,
        traversalFirst: true,
    });
    if (traversalAndSanctuaryAction) return traversalAndSanctuaryAction;

    if (prioritizedAttack !== null) {
        return { type: 'attack', direction: prioritizedAttack };
    }

    if (shouldPrioritizeFlagObjective) {
        return resolveAttackFallback(player, selectAttackDirection(game, player));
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

    const traversalFirst = true;
    const traversalAndSanctuaryAction = resolveTraversalAndSanctuaryAction({
        game,
        player,
        objective,
        defensiveProfile: true,
        traversalFirst,
    });
    if (traversalAndSanctuaryAction) return traversalAndSanctuaryAction;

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

function resolveTraversalAndSanctuaryAction(context: TraversalAndSanctuaryContext): VirtualAction | null {
    const { game, player, objective, defensiveProfile, traversalFirst } = context;
    const firstAction = traversalFirst
        ? resolveTraversalAction({ game, player, objective, defensiveProfile })
        : resolveSanctuaryCommand(game, player);
    if (firstAction) {
        return firstAction;
    }

    return traversalFirst ? resolveSanctuaryCommand(game, player) : resolveTraversalAction({ game, player, objective, defensiveProfile });
}

function resolveAttackFallback(player: Player, attackDirection: Direction | null): VirtualAction {
    if (player.state.remainingActions > 0 && attackDirection !== null) {
        return { type: 'attack', direction: attackDirection };
    }
    return { type: 'end-turn' };
}

function isFlagObjectiveMode(mode: VirtualObjective['mode']): boolean {
    return mode === 'return-flag' || mode === 'capture-flag';
}
