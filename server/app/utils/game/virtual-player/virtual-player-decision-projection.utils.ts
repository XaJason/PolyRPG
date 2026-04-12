import { MAX_PROJECTED_ADDITIONAL_DOOR_OPENINGS } from '@app/constants/virtual-player-decision.constants';
import { resolveBestObjectiveCostThroughDoors } from '@app/utils/game/virtual-player/virtual-player-door-evaluation.utils';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';

interface DoorProjectionContext {
    game: Game;
    player: Player;
    position: Coordinate;
    objectiveTarget: Coordinate | null;
    objectiveCost: number;
    allowOccupiedTarget: boolean;
}

interface TraversalComparisonContext {
    prioritizeObjectivePath: boolean;
    candidateCost: number;
    candidateScore: number;
    stationaryCost: number;
    stationaryScore: number;
    candidateProjectedCost: number;
    stationaryProjectedCost: number;
}

export function resolveProjectedObjectiveCostThroughDoor(context: DoorProjectionContext): number {
    if (!context.objectiveTarget) {
        return 0;
    }

    if (Number.isFinite(context.objectiveCost)) {
        return context.objectiveCost;
    }

    return resolveBestProjectedDoorCost(context);
}

export function isTraversalCandidateBetterThanStationary(context: TraversalComparisonContext): boolean {
    const bothUnreachable = !Number.isFinite(context.candidateCost) && !Number.isFinite(context.stationaryCost);
    if (bothUnreachable && context.candidateProjectedCost !== context.stationaryProjectedCost) {
        return context.candidateProjectedCost < context.stationaryProjectedCost;
    }

    if (context.prioritizeObjectivePath) {
        if (context.candidateCost !== context.stationaryCost) {
            return context.candidateCost < context.stationaryCost;
        }

        return Number.isFinite(context.candidateCost);
    }

    if (context.candidateScore !== context.stationaryScore) {
        return context.candidateScore > context.stationaryScore;
    }

    if (context.candidateCost < context.stationaryCost) {
        return true;
    }

    if (context.candidateCost > context.stationaryCost) {
        return false;
    }

    return Number.isFinite(context.candidateCost);
}

function resolveBestProjectedDoorCost(context: DoorProjectionContext): number {
    if (!context.objectiveTarget) {
        return context.objectiveCost;
    }

    const objectiveTarget = context.objectiveTarget as Coordinate;
    return resolveBestObjectiveCostThroughDoors({
        game: context.game,
        start: context.position,
        objectiveTarget,
        playerId: context.player.id,
        allowOccupiedTarget: context.allowOccupiedTarget,
        maxAdditionalDoorOpenings: MAX_PROJECTED_ADDITIONAL_DOOR_OPENINGS,
    });
}
