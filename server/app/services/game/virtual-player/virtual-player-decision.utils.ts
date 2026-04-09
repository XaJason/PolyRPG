import {
    resolveSanctuaryCommand,
    selectAttackDirection,
    selectAttackDirectionForTarget,
} from '@app/services/game/virtual-player/virtual-player-action-selection.utils';
import { resolveTraversalAction } from '@app/services/game/virtual-player/virtual-player-decision-traversal.utils';
import { VirtualObjective, findEnemyFlagHolder, resolveVirtualObjective } from '@app/services/game/virtual-player/virtual-player-objective.utils';
import { Direction } from '@common/enum/direction.enum';
import { GameStyle } from '@common/enum/game-style.enum';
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
    const objective = resolveVirtualObjective(game, player);
    if (player.specs.style === GameStyle.Offensive) {
        return selectOffensiveCommand(game, player, objective);
    }

    return selectDefensiveCommand(game, player, objective);
}

function selectOffensiveCommand(game: Game, player: Player, objective: VirtualObjective): VirtualAction {
    const shouldPrioritizeFlagObjective = isFlagObjectiveMode(objective.mode);
    if (!shouldPrioritizeFlagObjective) {
        const prioritizedAttack = resolvePrioritizedOffensiveAttack(game, player, objective);
        if (prioritizedAttack !== null) {
            return { type: 'attack', direction: prioritizedAttack };
        }
    }

    const traversalAndSanctuaryAction = resolveTraversalAndSanctuaryAction({
        game,
        player,
        objective,
        defensiveProfile: false,
        traversalFirst: true,
    });
    if (traversalAndSanctuaryAction) return traversalAndSanctuaryAction;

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
    const shouldPrioritizeFlagObjective = isFlagObjectiveMode(objective.mode);
    const attackDirection = selectAttackDirection(game, player);
    const holdPositionAction = resolveDefensiveHoldPositionAction(player, objective, attackDirection);
    if (holdPositionAction) return holdPositionAction;

    const traversalFirst = shouldPrioritizeFlagObjective;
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
