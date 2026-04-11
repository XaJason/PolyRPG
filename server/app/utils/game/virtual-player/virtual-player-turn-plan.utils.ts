import { VirtualActionType } from '@app/enum/virtual-action-type.enum';
import { VirtualObjectiveMode } from '@app/enum/virtual-objective-mode.enum';
import { VirtualAction } from '@app/model/schema/virtual-player-action.interface';
import {
    isDoorToggleCandidate,
    resolveDefensiveDoorClosureDirection,
    resolveSanctuaryApproachDirection,
    resolveSanctuaryCommand,
} from '@app/services/game/virtual-player/virtual-player-action-selection.utils';
import { VirtualObjective, resolveVirtualObjective } from '@app/services/game/virtual-player/virtual-player-objective.utils';
import { getTargetPosition } from '@app/utils/game/game-movement.utils';
import { listMovableDirections } from '@app/utils/game/game-virtual-player-path.utils';
import { getTileMovementCost } from '@app/utils/game/game.utils';
import { resolveNonCtfDefensiveFallbackTarget, selectVirtualCommand } from '@app/utils/game/virtual-player/virtual-player-decision.utils';
import { resolveVirtualObjectiveRoutePlan } from '@app/utils/game/virtual-player/virtual-player-route-planning.utils';
import { ACTIONABLE_DIRECTIONS, MOVEMENTS } from '@common/constants';
import { Direction } from '@common/enum/direction.enum';
import { GameStyle } from '@common/enum/game-style.enum';
import { GameType } from '@common/enum/game-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';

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
    const optionalAction = resolveOptionalAction(game, player, movementOutcome.finalPosition, objective);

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
                mode: VirtualObjectiveMode.EngageEnemy,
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
    if (command.type !== VirtualActionType.Move) {
        return;
    }

    plan.expectedPosition = resolveNextExpectedPosition(plan.expectedPosition, command);
}

function resolvePlannedMovement(game: Game, player: Player, objective: VirtualObjective): PlannedMovementOutcome {
    const playerPosition = player.state.position;
    if (!canPlanMovement(playerPosition, objective.target, player.state.remainingMoves)) {
        return buildEmptyMovementOutcome(playerPosition, player.state.remainingMoves);
    }

    const routePlan = resolveVirtualObjectiveRoutePlan(game, player, objective);
    if (routePlan.directions.length === 0 && !routePlan.doorTarget) {
        return buildEmptyMovementOutcome(playerPosition, player.state.remainingMoves);
    }

    const projectedPlayer = createProjectedPlayer(player, playerPosition, player.state.remainingMoves);
    const commands = collectPlannedMoveCommands(game, projectedPlayer, routePlan.directions);
    appendDoorToggleCommandIfReachable(commands, game, projectedPlayer, routePlan.doorTarget);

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

function appendDoorToggleCommandIfReachable(commands: VirtualAction[], game: Game, projectedPlayer: Player, doorTarget: Coordinate | null): void {
    if (!doorTarget || projectedPlayer.state.remainingActions <= 0 || !projectedPlayer.state.position) {
        return;
    }

    const doorDirection = resolveDirectionTowardsCoordinate(projectedPlayer.state.position, doorTarget);
    if (doorDirection === null) {
        return;
    }

    if (!isDoorToggleCandidate(game, projectedPlayer, doorTarget)) {
        return;
    }

    commands.push({ type: VirtualActionType.Door, direction: doorDirection });
}

function resolveDirectionTowardsCoordinate(origin: Coordinate, target: Coordinate): Direction | null {
    for (const direction of ACTIONABLE_DIRECTIONS) {
        const movement = MOVEMENTS[direction];
        const adjacentCoordinate = {
            x: origin.x + movement.x,
            y: origin.y + movement.y,
        };

        if (adjacentCoordinate.x === target.x && adjacentCoordinate.y === target.y) {
            return direction;
        }
    }

    return null;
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

        commands.push({ type: VirtualActionType.Move, direction });
        projectedPlayer.state.position = nextPosition;
        projectedPlayer.state.remainingMoves -= movementCost;
    }

    return commands;
}

function resolveOptionalAction(game: Game, player: Player, terminalPosition: Coordinate | null, objective: VirtualObjective): VirtualAction | null {
    if (!terminalPosition || player.state.remainingActions <= 0) {
        return null;
    }

    const actionProbePlayer = createProjectedPlayer(player, terminalPosition, NO_MOVE_BUDGET);
    const actionCandidate = selectVirtualCommand(game, actionProbePlayer);
    return isOptionalActionCommand(actionCandidate, game, objective) ? actionCandidate : null;
}

function isOptionalActionCommand(command: VirtualAction, game: Game, objective: VirtualObjective): boolean {
    if (command.type === VirtualActionType.Attack && shouldSkipOptionalAttackForObjective(game, objective)) {
        return false;
    }

    return command.type === VirtualActionType.Attack || command.type === VirtualActionType.Door || command.type === VirtualActionType.Sanctuary;
}

function shouldSkipOptionalAttackForObjective(game: Game, objective: VirtualObjective): boolean {
    if (game.gameMap.gameType !== GameType.Ctf) {
        return false;
    }

    return objective.mode === VirtualObjectiveMode.CaptureFlag || objective.mode === VirtualObjectiveMode.ReturnFlag;
}

function isDirectionCurrentlyMovable(game: Game, player: Player, direction: Direction): boolean {
    return listMovableDirections(game, player).includes(direction);
}

function resolveNextExpectedPosition(
    currentPosition: Coordinate | null,
    command: Extract<VirtualAction, { type: VirtualActionType.Move }>,
): Coordinate | null {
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
