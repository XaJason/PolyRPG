import { SANCTUARY_HEAL_PER_STACK } from '@app/constants/game-sanctuary.constants';
import {
    VirtualObjective,
    countAdjacentEnemies,
    findEnemyFlagHolder,
    findNearestEnemy,
    isFlagAt,
    resolveVirtualObjective,
} from '@app/services/game/virtual-player/virtual-player-objective.utils';
import { resolveTargetPlayer } from '@app/utils/game/game-combat-targeting.utils';
import { getTargetPosition } from '@app/utils/game/game-movement.utils';
import { findNextDirectionTowards, getManhattanDistance, listMovableDirections } from '@app/utils/game/game-virtual-player-path.utils';
import { isTileOccupied } from '@app/utils/game/game.utils';
import { ACTIONABLE_DIRECTIONS } from '@common/constants';
import { Direction } from '@common/enum/direction.enum';
import { GameStyle } from '@common/enum/game-style.enum';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { SanctuaryInteractionMode } from '@common/enum/sanctuary-interaction-mode.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { VirtualAction } from '@common/interface/virtual-player-action.interface';

const DEFAULT_ENEMY_DISTANCE = 5;
const OBJECTIVE_DISTANCE_WEIGHT = 4;
const OBJECTIVE_PRIORITY_WEIGHT = 2;
const RETURN_FLAG_WEIGHT = 3;
const DEFENSIVE_DISTANCE_WEIGHT = 3;
const DEFENSIVE_ADJACENT_PENALTY = 6;
const OFFENSIVE_ADJACENT_BONUS = 2;
const ENEMY_DISTANCE_PENALTY = 1;
const FLAG_CAPTURE_BONUS = 50;

interface AdjacentEnemyOption {
    direction: Direction;
    player: Player;
}

interface MovementScoreContext {
    game: Game;
    player: Player;
    objective: VirtualObjective;
    nearestEnemy: Player | null;
    defensiveProfile: boolean;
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
    const prioritizedAttack = resolvePrioritizedOffensiveAttack(game, player, objective);
    if (prioritizedAttack !== null) {
        return { type: 'attack', direction: prioritizedAttack };
    }

    const sanctuaryCommand = resolveSanctuaryCommand(game, player);
    if (sanctuaryCommand) {
        return sanctuaryCommand;
    }

    const moveDirection = selectMovementDirection(game, player, objective, false);
    if (moveDirection !== null) {
        return { type: 'move', direction: moveDirection };
    }

    return resolveFallbackCommand(game, player, objective.target);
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
    if (objective.mode === 'defensive-intercept' && objective.shouldHoldPosition) {
        if (player.state.remainingActions > 0 && attackDirection !== null) {
            return { type: 'attack', direction: attackDirection };
        }

        return { type: 'end-turn' };
    }

    const sanctuaryCommand = resolveSanctuaryCommand(game, player);
    if (sanctuaryCommand) {
        return sanctuaryCommand;
    }

    const moveDirection = selectMovementDirection(game, player, objective, true);
    if (moveDirection !== null) {
        return { type: 'move', direction: moveDirection };
    }

    if (player.state.remainingActions > 0 && attackDirection !== null) {
        return { type: 'attack', direction: attackDirection };
    }

    return resolveFallbackCommand(game, player, objective.target);
}

function resolveFallbackCommand(game: Game, player: Player, objectiveTarget: Coordinate | null): VirtualAction {
    const doorDirection = resolveDoorDirection(game, player, objectiveTarget);
    if (doorDirection !== null) {
        return { type: 'door', direction: doorDirection };
    }

    return { type: 'end-turn' };
}

function selectMovementDirection(game: Game, player: Player, objective: VirtualObjective, defensiveProfile: boolean): Direction | null {
    if (player.state.remainingMoves < 0) {
        return null;
    }

    const movableDirections = listMovableDirections(game, player);
    if (movableDirections.length === 0) {
        return null;
    }

    const pathDirection = resolvePathDirection(game, player, objective, movableDirections);
    if (pathDirection !== null) {
        return pathDirection;
    }

    const nearestEnemy = findNearestEnemy(game, player);
    return resolveBestScoredDirection({ game, player, objective, nearestEnemy, defensiveProfile }, movableDirections);
}

function resolvePathDirection(game: Game, player: Player, objective: VirtualObjective, movableDirections: Direction[]): Direction | null {
    if (!objective.target) {
        return null;
    }

    const allowOccupiedTarget = objective.mode === 'chase-flag-holder';
    const pathDirection = findNextDirectionTowards(game, player, objective.target, allowOccupiedTarget);
    const shouldPrioritizePath =
        objective.mode === 'return-flag' ||
        objective.mode === 'capture-flag' ||
        objective.mode === 'chase-flag-holder' ||
        objective.mode === 'defensive-intercept';

    if (!pathDirection || !movableDirections.includes(pathDirection) || !shouldPrioritizePath) {
        return null;
    }

    return pathDirection;
}

function resolveBestScoredDirection(scoreContext: MovementScoreContext, movableDirections: Direction[]): Direction | null {
    let bestDirection: Direction | null = null;
    let bestScore = Number.NEGATIVE_INFINITY;

    for (const direction of movableDirections) {
        const score = scoreMovementOption(scoreContext, direction);
        if (score > bestScore) {
            bestScore = score;
            bestDirection = direction;
        }
    }

    return bestDirection;
}

function scoreMovementOption(scoreContext: MovementScoreContext, direction: Direction): number {
    const { game, player, objective, nearestEnemy, defensiveProfile } = scoreContext;

    const nextPosition = getTargetPosition(player, direction);
    const distanceToObjective = objective.target ? getManhattanDistance(nextPosition, objective.target) : 0;
    const distanceToEnemy = nearestEnemy?.state.position ? getManhattanDistance(nextPosition, nearestEnemy.state.position) : DEFAULT_ENEMY_DISTANCE;
    const adjacentEnemies = countAdjacentEnemies(game, player, nextPosition);

    let score = 0;
    score -= distanceToObjective * OBJECTIVE_DISTANCE_WEIGHT;
    score -= getObjectivePriorityPenalty(objective.mode, distanceToObjective);

    if (defensiveProfile && objective.mode !== 'defensive-intercept') {
        score += distanceToEnemy * DEFENSIVE_DISTANCE_WEIGHT;
        score -= adjacentEnemies * DEFENSIVE_ADJACENT_PENALTY;
    } else {
        score -= distanceToEnemy * ENEMY_DISTANCE_PENALTY;
        score += adjacentEnemies * OFFENSIVE_ADJACENT_BONUS;
    }

    if (!player.state.hasFlag && isFlagAt(game, nextPosition)) {
        score += FLAG_CAPTURE_BONUS;
    }

    return score;
}

function getObjectivePriorityPenalty(mode: VirtualObjective['mode'], distanceToObjective: number): number {
    if (mode === 'chase-flag-holder' || mode === 'defensive-intercept') {
        return distanceToObjective * OBJECTIVE_PRIORITY_WEIGHT;
    }

    if (mode === 'return-flag') {
        return distanceToObjective * RETURN_FLAG_WEIGHT;
    }

    return 0;
}

function selectAttackDirection(game: Game, player: Player): Direction | null {
    if (player.state.remainingActions <= 0) {
        return null;
    }

    const adjacentEnemies = getAdjacentEnemies(game, player);
    if (adjacentEnemies.length === 0) {
        return null;
    }

    const enemyFlagHolder = findEnemyFlagHolder(game, player);
    adjacentEnemies.sort((left, right) => compareEnemyPriority(left, right, enemyFlagHolder?.id));

    return adjacentEnemies[0].direction;
}

function compareEnemyPriority(left: AdjacentEnemyOption, right: AdjacentEnemyOption, flagHolderId?: string): number {
    const leftFlagPriority = left.player.id === flagHolderId ? 1 : 0;
    const rightFlagPriority = right.player.id === flagHolderId ? 1 : 0;
    if (leftFlagPriority !== rightFlagPriority) {
        return rightFlagPriority - leftFlagPriority;
    }

    const leftPlayerState = left.player.state;
    const rightPlayerState = right.player.state;
    const leftRemainingHealth = leftPlayerState.remainingHealth;
    const rightRemainingHealth = rightPlayerState.remainingHealth;
    return leftRemainingHealth - rightRemainingHealth;
}

function selectAttackDirectionForTarget(game: Game, player: Player, targetPlayerId: string): Direction | null {
    const targetOption = getAdjacentEnemies(game, player).find((option) => option.player.id === targetPlayerId);
    return targetOption?.direction ?? null;
}

function getAdjacentEnemies(game: Game, player: Player): AdjacentEnemyOption[] {
    const adjacentEnemies: AdjacentEnemyOption[] = [];

    for (const direction of ACTIONABLE_DIRECTIONS) {
        const targetPlayer = resolveTargetPlayer(player, direction, game);
        if (targetPlayer) {
            adjacentEnemies.push({ direction, player: targetPlayer });
        }
    }

    return adjacentEnemies;
}

function resolveSanctuaryCommand(game: Game, player: Player): VirtualAction | null {
    if (player.state.remainingActions <= 0) {
        return null;
    }

    for (const direction of ACTIONABLE_DIRECTIONS) {
        const targetPosition = getTargetPosition(player, direction);
        const targetRow = game.gameMap.tiles[targetPosition.x];
        const targetTile = targetRow?.[targetPosition.y];
        const mapObject = targetTile?.object;
        if (!mapObject || mapObject.cooldown > 0) {
            continue;
        }

        if (isHealthSanctuaryWorthUsing(player, mapObject.type) || isCombatSanctuaryWorthUsing(player, mapObject.type)) {
            return { type: 'sanctuary', direction, mode: SanctuaryInteractionMode.Normal };
        }
    }

    return null;
}

function isHealthSanctuaryWorthUsing(player: Player, objectType: MapObjectType): boolean {
    if (objectType !== MapObjectType.HealthSanctuary) {
        return false;
    }

    const missingHealth = player.specs.health - player.state.remainingHealth;
    return missingHealth >= SANCTUARY_HEAL_PER_STACK;
}

function isCombatSanctuaryWorthUsing(player: Player, objectType: MapObjectType): boolean {
    if (objectType !== MapObjectType.CombatSanctuary) {
        return false;
    }

    const combatBonus = player.state.combatSanctuaryBonus;
    const hasActiveBonus = combatBonus?.isActive && (combatBonus.turnsRemaining ?? 0) > 0;
    return !hasActiveBonus;
}

function resolveDoorDirection(game: Game, player: Player, objectiveTarget: Coordinate | null): Direction | null {
    if (player.state.remainingActions <= 0) {
        return null;
    }

    let bestDirection: Direction | null = null;
    let bestScore = Number.NEGATIVE_INFINITY;

    for (const direction of ACTIONABLE_DIRECTIONS) {
        const targetPosition = getTargetPosition(player, direction);
        if (!isDoorToggleCandidate(game, player, targetPosition)) {
            continue;
        }

        const score = objectiveTarget ? -getManhattanDistance(targetPosition, objectiveTarget) : 0;
        if (score > bestScore) {
            bestScore = score;
            bestDirection = direction;
        }
    }

    return bestDirection;
}

function isDoorToggleCandidate(game: Game, player: Player, targetPosition: Coordinate): boolean {
    const targetRow = game.gameMap.tiles[targetPosition.x];
    const targetTile = targetRow?.[targetPosition.y];
    if (!targetTile || targetTile.terrainType !== MapTerrainType.ClosedDoor || !!targetTile.object) {
        return false;
    }

    return !isTileOccupied(targetPosition, {
        players: game.players,
        excludePlayerId: player.id,
        ignorePlayersWhoLeft: true,
    });
}
