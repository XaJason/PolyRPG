import { VirtualActionType } from '@app/enum/virtual-action-type.enum';
import { VirtualAction } from '@app/game/interfaces/virtual-player-action.interface';
import type { VirtualTurnPlan } from '@app/game/interfaces/virtual-player/virtual-player-turn-plan.interface';
import { listMovableDirections } from '@app/utils/game/game-virtual-player-path.utils';
import { areCoordinatesEqual, resolveVirtualObjective } from '@app/utils/game/virtual-player/virtual-player-objective.utils';
import { peekVirtualTurnPlanCommand } from '@app/utils/game/virtual-player/virtual-player-turn-plan.utils';
import { isDefensiveVirtualPlayer } from '@app/utils/game/virtual-player/virtual-player-type.utils';
import { GameType } from '@common/enum/game-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';

interface VirtualTurnPlanValidationContext {
    plan: VirtualTurnPlan;
    game: Game;
    player: Player;
}

export function shouldRebuildVirtualTurnPlan(context: VirtualTurnPlanValidationContext): boolean {
    if (context.plan.nextCommandIndex >= context.plan.commands.length) {
        return true;
    }

    if (hasObjectiveChanged(context)) {
        return true;
    }

    if (!areOptionalCoordinatesEqual(context.plan.expectedPosition, context.player.state.position)) {
        return true;
    }

    const nextCommand = peekVirtualTurnPlanCommand(context.plan);
    if (!nextCommand) {
        return true;
    }

    return isNextCommandInvalid(nextCommand, context.game, context.player);
}

function hasObjectiveChanged(context: VirtualTurnPlanValidationContext): boolean {
    if (context.game.gameMap.gameType !== GameType.Ctf && isDefensiveVirtualPlayer(context.player)) {
        return false;
    }

    const currentObjective = resolveVirtualObjective(context.game, context.player);
    if (currentObjective.mode !== context.plan.objective.mode) {
        return true;
    }

    return !areOptionalCoordinatesEqual(currentObjective.target, context.plan.objective.target);
}

function isNextCommandInvalid(command: VirtualAction, game: Game, player: Player): boolean {
    switch (command.type) {
        case VirtualActionType.Move:
            if (!player.state.position) {
                return true;
            }
            return !listMovableDirections(game, player).includes(command.direction);
        case VirtualActionType.Attack:
        case VirtualActionType.Door:
        case VirtualActionType.Sanctuary:
            return player.state.remainingActions <= 0;
        default:
            return false;
    }
}

function areOptionalCoordinatesEqual(first: Coordinate | null | undefined, second: Coordinate | null | undefined): boolean {
    if (!first || !second) {
        return !first && !second;
    }

    return areCoordinatesEqual(first, second);
}
