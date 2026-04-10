import {
    resolveDefensiveDoorClosureDirection,
    resolveSanctuaryApproachDirection,
    resolveSanctuaryCommand,
} from '@app/services/game/virtual-player/virtual-player-action-selection.utils';
import { VirtualObjective, resolveVirtualObjective } from '@app/services/game/virtual-player/virtual-player-objective.utils';
import { getTargetPosition } from '@app/utils/game/game-movement.utils';
import { findDirectionsTowards, listMovableDirections } from '@app/utils/game/game-virtual-player-path.utils';
import { getTileMovementCost } from '@app/utils/game/game.utils';
import { allowsOccupiedObjectiveTarget } from '@app/utils/game/virtual-player/virtual-player-decision-scoring.utils';
import { resolveNonCtfDefensiveFallbackTarget, selectVirtualCommand } from '@app/utils/game/virtual-player/virtual-player-decision.utils';
import { MOVEMENTS } from '@common/constants';
import { Direction } from '@common/enum/direction.enum';
import { GameStyle } from '@common/enum/game-style.enum';
import { GameType } from '@common/enum/game-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { VirtualAction } from '@common/interface/virtual-player-action.interface';

const NO_MOVE_BUDGET = -1;

interface PlannedMovementOutcome {
    commands: VirtualAction[];
    finalPosition: Coordinate | null;
    remainingMoves: number;
}

export interface VirtualTurnPlan {
    objective: VirtualObjective;
    commands: VirtualAction[];
    nextCommandIndex: number;
    expectedPosition: Coordinate | null;
}

export function buildVirtualTurnPlan(game: Game, player: Player): VirtualTurnPlan {
    const objective = resolveVirtualObjective(game, player);
    const movementOutcome = resolveTurnMovementOutcome(game, player, objective);
    const optionalAction = resolveOptionalAction(game, player, movementOutcome.finalPosition);

    const commands = [...movementOutcome.commands];
    if (optionalAction) {
        commands.push(optionalAction);
    }

    if (commands.length === 0) {
        commands.push(selectVirtualCommand(game, player));
    }

    return {
        objective: cloneObjective(objective),
        commands,
        nextCommandIndex: 0,
        expectedPosition: cloneCoordinate(player.state.position),
    };
}

function resolveTurnMovementOutcome(game: Game, player: Player, objective: VirtualObjective): PlannedMovementOutcome {
    if (shouldUseDefensiveFallbackPathPlanning(game, player)) {
        const fallbackTarget = resolveNonCtfDefensiveFallbackTarget(game, player);
        if (fallbackTarget) {
            const fallbackObjective = {
                mode: 'engage-enemy' as const,
                target: fallbackTarget,
                shouldHoldPosition: false,
            };

            return resolvePlannedMovement(game, player, fallbackObjective);
        }
    }

    return shouldUseObjectivePathPlanning(game, player)
        ? resolvePlannedMovement(game, player, objective)
        : buildEmptyMovementOutcome(player.state.position, player.state.remainingMoves);
}

function shouldUseDefensiveFallbackPathPlanning(game: Game, player: Player): boolean {
    if (game.gameMap.gameType === GameType.Ctf || player.specs.style !== GameStyle.Defensive) {
        return false;
    }

    if (resolveSanctuaryCommand(game, player)) {
        return false;
    }

    if (resolveSanctuaryApproachDirection(game, player) !== null) {
        return false;
    }

    if (resolveDefensiveDoorClosureDirection(game, player) !== null) {
        return false;
    }

    return true;
}

function shouldUseObjectivePathPlanning(game: Game, player: Player): boolean {
    if (game.gameMap.gameType !== GameType.Ctf && player.specs.style === GameStyle.Defensive) {
        return false;
    }

    return true;
}

export function peekVirtualTurnPlanCommand(plan: VirtualTurnPlan): VirtualAction | null {
    return plan.commands[plan.nextCommandIndex] ?? null;
}

export function consumeVirtualTurnPlanCommand(plan: VirtualTurnPlan, command: VirtualAction): void {
    if (plan.nextCommandIndex >= plan.commands.length) {
        return;
    }

    plan.nextCommandIndex += 1;
    if (command.type !== 'move') {
        return;
    }

    plan.expectedPosition = resolveNextExpectedPosition(plan.expectedPosition, command);
}

function resolvePlannedMovement(game: Game, player: Player, objective: VirtualObjective): PlannedMovementOutcome {
    const playerPosition = player.state.position;
    if (!canPlanMovement(playerPosition, objective.target, player.state.remainingMoves)) {
        return buildEmptyMovementOutcome(playerPosition, player.state.remainingMoves);
    }

    const routeDirections = resolveRouteDirections(game, player, objective);
    if (routeDirections.length === 0) {
        return buildEmptyMovementOutcome(playerPosition, player.state.remainingMoves);
    }

    const projectedPlayer = createProjectedPlayer(player, playerPosition, player.state.remainingMoves);
    const commands = collectPlannedMoveCommands(game, projectedPlayer, routeDirections);

    return {
        commands,
        finalPosition: cloneCoordinate(projectedPlayer.state.position),
        remainingMoves: projectedPlayer.state.remainingMoves,
    };
}

function canPlanMovement(position: Coordinate | null | undefined, target: Coordinate | null, remainingMoves: number): position is Coordinate {
    return !!position && !!target && remainingMoves >= 0;
}

function buildEmptyMovementOutcome(position: Coordinate | null | undefined, remainingMoves: number): PlannedMovementOutcome {
    return {
        commands: [],
        finalPosition: cloneCoordinate(position),
        remainingMoves,
    };
}

function resolveRouteDirections(game: Game, player: Player, objective: VirtualObjective): Direction[] {
    return findDirectionsTowards(game, player, objective.target as Coordinate, allowsOccupiedObjectiveTarget(objective.mode)) ?? [];
}

function collectPlannedMoveCommands(game: Game, projectedPlayer: Player, routeDirections: Direction[]): VirtualAction[] {
    const commands: VirtualAction[] = [];
    for (const direction of routeDirections) {
        if (!isDirectionCurrentlyMovable(game, projectedPlayer, direction)) {
            break;
        }

        const nextPosition = getTargetPosition(projectedPlayer, direction);
        const movementCost = getTileMovementCost(game, nextPosition);
        if (movementCost < 0 || movementCost > projectedPlayer.state.remainingMoves) {
            break;
        }

        commands.push({ type: 'move', direction });
        projectedPlayer.state.position = nextPosition;
        projectedPlayer.state.remainingMoves -= movementCost;
    }

    return commands;
}

function resolveOptionalAction(game: Game, player: Player, terminalPosition: Coordinate | null): VirtualAction | null {
    if (!terminalPosition || player.state.remainingActions <= 0) {
        return null;
    }

    const actionProbePlayer = createProjectedPlayer(player, terminalPosition, NO_MOVE_BUDGET);
    const actionCandidate = selectVirtualCommand(game, actionProbePlayer);
    return isOptionalActionCommand(actionCandidate) ? actionCandidate : null;
}

function isOptionalActionCommand(command: VirtualAction): boolean {
    return command.type === 'attack' || command.type === 'door' || command.type === 'sanctuary';
}

function isDirectionCurrentlyMovable(game: Game, player: Player, direction: Direction): boolean {
    return listMovableDirections(game, player).includes(direction);
}

function resolveNextExpectedPosition(currentPosition: Coordinate | null, command: Extract<VirtualAction, { type: 'move' }>): Coordinate | null {
    if (!currentPosition) {
        return null;
    }

    const movement = MOVEMENTS[command.direction];
    if (!movement) {
        return currentPosition;
    }

    return {
        x: currentPosition.x + movement.x,
        y: currentPosition.y + movement.y,
    };
}

function createProjectedPlayer(player: Player, position: Coordinate, remainingMoves: number): Player {
    return {
        ...player,
        state: {
            ...player.state,
            position: cloneCoordinate(position),
            remainingMoves,
        },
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
