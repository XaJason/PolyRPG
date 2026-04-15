import type { VirtualObjective } from '@app/game/interfaces/virtual-player/virtual-player-objective.interface';
import type { RoutePlan } from '@app/game/interfaces/virtual-player/virtual-player-route-plan.interface';
import { computeWeightedPathCostFromPlayer, findDirectionsTowards } from '@app/utils/game/game-virtual-player-path.utils';
import { allowsOccupiedObjectiveTarget } from '@app/utils/game/virtual-player/virtual-player-decision-scoring.utils';
import { buildGameWithAllDoorsOpened, resolveFirstClosedDoorOnDirections } from '@app/utils/game/virtual-player/virtual-player-door-evaluation.utils';
import { Direction } from '@common/enum/direction.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';

interface DoorAwareRouteContext {
    game: Game;
    projectedGame: Game;
    player: Player;
    objective: VirtualObjective;
    objectiveRoute: Direction[];
}

interface ProjectedRouteContext {
    game: Game;
    playerPosition: Coordinate;
    projectedRoute: Direction[];
}

interface ProjectedRouteSelectionContext extends DoorAwareRouteContext {
    projectedRoute: Direction[];
}

export function resolveVirtualObjectiveRoutePlan(game: Game, player: Player, objective: VirtualObjective): RoutePlan {
    const objectiveRoute = resolveRouteDirections(game, player, objective);
    const playerPosition = player.state.position;
    if (!playerPosition) return buildDirectRoutePlan(objectiveRoute);

    const projectedGame = buildGameWithAllDoorsOpened(game);
    const projectedRoute = resolveRouteDirections(projectedGame, player, objective);
    const shouldUseProjectedRoutePlan = shouldUseProjectedRoute({ game, projectedGame, player, objective, objectiveRoute, projectedRoute });
    if (!shouldUseProjectedRoutePlan) return buildDirectRoutePlan(objectiveRoute);

    return buildProjectedRoutePlan({ game, playerPosition, projectedRoute });
}

function buildDirectRoutePlan(directions: Direction[]): RoutePlan {
    return {
        directions,
        doorTarget: null,
    };
}

function buildProjectedRoutePlan(context: ProjectedRouteContext): RoutePlan {
    const firstClosedDoorTarget = resolveFirstClosedDoorOnDirections(context.game, context.playerPosition, context.projectedRoute);
    return {
        directions: context.projectedRoute,
        doorTarget: firstClosedDoorTarget,
    };
}

function shouldUseProjectedRoute(context: ProjectedRouteSelectionContext): boolean {
    if (context.projectedRoute.length === 0) {
        return false;
    }

    return shouldUseDoorAwareRoute(context);
}

function resolveRouteDirections(game: Game, player: Player, objective: VirtualObjective): Direction[] {
    if (!objective.target) {
        return [];
    }

    const objectiveTarget = objective.target as Coordinate;
    return (
        findDirectionsTowards(game, player, {
            target: objectiveTarget,
            allowOccupiedTarget: allowsOccupiedObjectiveTarget(objective.mode),
        }) ?? []
    );
}

function resolveObjectiveCost(game: Game, player: Player, objective: VirtualObjective): number | null {
    if (!objective.target) {
        return null;
    }

    return computeWeightedPathCostFromPlayer(game, player, objective.target, {
        allowOccupiedTarget: allowsOccupiedObjectiveTarget(objective.mode),
    });
}
function shouldUseDoorAwareRoute(context: DoorAwareRouteContext): boolean {
    if (context.objectiveRoute.length === 0) {
        return true;
    }

    const objectiveCost = resolveObjectiveCost(context.game, context.player, context.objective);
    const projectedCost = resolveObjectiveCost(context.projectedGame, context.player, context.objective);
    if (objectiveCost === null || projectedCost === null) {
        return objectiveCost === null && projectedCost !== null;
    }

    return projectedCost < objectiveCost;
}
