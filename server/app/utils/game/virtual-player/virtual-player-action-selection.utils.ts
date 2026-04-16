import { SANCTUARY_HEAL_PER_STACK } from '@app/constants/game-sanctuary.constants';
import { VirtualActionType } from '@app/enum/virtual-action-type.enum';
import { VirtualAction } from '@app/game/interfaces/virtual-player-action.interface';
import { resolveTargetPlayer } from '@app/utils/game/game-combat-targeting.utils';
import { getTargetPosition } from '@app/utils/game/game-movement.utils';
import { computeWeightedPathCost } from '@app/utils/game/game-virtual-player-path.utils';
import { isTileOccupied } from '@app/utils/game/game.utils';
import { findEnemyFlagHolder, isEnemyPlayer } from '@app/utils/game/virtual-player/virtual-player-objective.utils';
import { ACTIONABLE_DIRECTIONS } from '@common/common.constants';
import { Direction } from '@common/enum/direction.enum';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { SanctuaryInteractionMode } from '@common/enum/sanctuary-interaction-mode.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';

interface AdjacentEnemyOption {
    direction: Direction;
    player: Player;
}

interface DoorClosureCandidate {
    direction: Direction;
    doorPosition: Coordinate;
}

interface DoorClosureSelectionContext {
    game: Game;
    player: Player;
    doorCandidates: DoorClosureCandidate[];
    baseNearestEnemyCost: number;
}

export function selectAttackDirection(game: Game, player: Player): Direction | null {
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

export function selectAttackDirectionForTarget(game: Game, player: Player, targetPlayerId: string): Direction | null {
    const targetOption = getAdjacentEnemies(game, player).find((option) => option.player.id === targetPlayerId);
    return targetOption?.direction ?? null;
}

export function resolveSanctuaryCommand(game: Game, player: Player): VirtualAction | null {
    if (player.state.remainingActions <= 0) {
        return null;
    }

    const gameMap = game.gameMap;
    const mapTiles = gameMap.tiles;
    for (const direction of ACTIONABLE_DIRECTIONS) {
        const targetPosition = getTargetPosition(player, direction);
        const targetRow = mapTiles[targetPosition.x];
        const targetTile = targetRow?.[targetPosition.y];
        const mapObject = targetTile?.object;
        if (!mapObject || mapObject.cooldown > 0) {
            continue;
        }

        if (isHealthSanctuaryWorthUsing(player, mapObject.type) || isCombatSanctuaryWorthUsing(player, mapObject.type)) {
            return { type: VirtualActionType.Sanctuary, direction, mode: SanctuaryInteractionMode.Normal };
        }
    }

    return null;
}

export function resolveDefensiveDoorClosureDirection(game: Game, player: Player): Direction | null {
    const baseNearestEnemyCost = resolveBaseDefensiveDoorClosureCost(game, player);
    if (baseNearestEnemyCost === null) {
        return null;
    }

    const doorCandidates = resolveOpenDoorClosureCandidates(game, player);
    if (doorCandidates.length === 0) {
        return null;
    }

    return selectBestDoorClosureDirection({
        game,
        player,
        doorCandidates,
        baseNearestEnemyCost,
    });
}

function resolveBaseDefensiveDoorClosureCost(game: Game, player: Player): number | null {
    if (!player.state.position || player.state.remainingActions <= 0) {
        return null;
    }

    return resolveNearestEnemyPathCostToPlayer(game, player);
}

function resolveOpenDoorClosureCandidates(game: Game, player: Player): DoorClosureCandidate[] {
    const candidates: DoorClosureCandidate[] = [];
    for (const direction of ACTIONABLE_DIRECTIONS) {
        const doorPosition = getTargetPosition(player, direction);
        if (!isOpenDoorToggleCandidate(game, player, doorPosition)) {
            continue;
        }

        candidates.push({ direction, doorPosition });
    }

    return candidates;
}

function selectBestDoorClosureDirection(context: DoorClosureSelectionContext): Direction | null {
    const { game, player, doorCandidates, baseNearestEnemyCost } = context;
    let bestDirection: Direction | null = null;
    let bestNearestEnemyCost = baseNearestEnemyCost;

    for (const doorCandidate of doorCandidates) {
        const simulatedNearestEnemyCost = resolveSimulatedNearestEnemyCost(game, player, doorCandidate.doorPosition);
        if (simulatedNearestEnemyCost === null) {
            return doorCandidate.direction;
        }

        if (simulatedNearestEnemyCost > bestNearestEnemyCost) {
            bestNearestEnemyCost = simulatedNearestEnemyCost;
            bestDirection = doorCandidate.direction;
        }
    }

    return bestDirection;
}

function resolveSimulatedNearestEnemyCost(game: Game, player: Player, doorPosition: Coordinate): number | null {
    const simulatedGame = buildDoorClosedSimulation(game, doorPosition);
    return resolveNearestEnemyPathCostToPlayer(simulatedGame, player);
}

function isOpenDoorToggleCandidate(game: Game, player: Player, targetPosition: Coordinate): boolean {
    const gameMap = game.gameMap;
    const mapTiles = gameMap.tiles;
    const targetRow = mapTiles[targetPosition.x];
    const targetTile = targetRow?.[targetPosition.y];
    if (!targetTile || targetTile.terrainType !== MapTerrainType.OpenDoor || !!targetTile.object) {
        return false;
    }

    return !isTileOccupied(targetPosition, {
        players: game.players,
        excludePlayerId: player.id,
        ignorePlayersWhoLeft: true,
    });
}

export function isDoorToggleCandidate(game: Game, player: Player, targetPosition: Coordinate): boolean {
    const gameMap = game.gameMap;
    const mapTiles = gameMap.tiles;
    const targetRow = mapTiles[targetPosition.x];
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

function compareEnemyPriority(left: AdjacentEnemyOption, right: AdjacentEnemyOption, flagHolderId?: string): number {
    const leftFlagPriority = left.player.id === flagHolderId ? 1 : 0;
    const rightFlagPriority = right.player.id === flagHolderId ? 1 : 0;
    if (leftFlagPriority !== rightFlagPriority) {
        return rightFlagPriority - leftFlagPriority;
    }

    const leftState = left.player.state;
    const rightState = right.player.state;
    const leftRemainingHealth = leftState.remainingHealth;
    const rightRemainingHealth = rightState.remainingHealth;
    return leftRemainingHealth - rightRemainingHealth;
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

function resolveNearestEnemyPathCostToPlayer(game: Game, player: Player): number | null {
    const playerPosition = player.state.position;
    if (!playerPosition) {
        return null;
    }

    let nearestEnemyCost: number | null = null;
    for (const candidate of game.players) {
        const enemyPosition = candidate.state.position;
        if (!enemyPosition || !isEnemyPlayer(game, player, candidate)) {
            continue;
        }

        const candidateCost = computeWeightedPathCost(game, enemyPosition, {
            target: playerPosition,
            options: {
                excludePlayerId: candidate.id,
                allowOccupiedTarget: true,
            },
        });
        if (candidateCost === null) {
            continue;
        }

        if (nearestEnemyCost === null || candidateCost < nearestEnemyCost) {
            nearestEnemyCost = candidateCost;
        }
    }

    return nearestEnemyCost;
}

function buildDoorClosedSimulation(game: Game, doorCoordinate: Coordinate): Game {
    const gameMap = game.gameMap;
    const mapTiles = gameMap.tiles;
    const simulatedTiles = mapTiles.map((row, rowIndex) =>
        row.map((tile, colIndex) => {
            if (rowIndex !== doorCoordinate.x || colIndex !== doorCoordinate.y) {
                return tile;
            }

            return {
                ...tile,
                terrainType: MapTerrainType.ClosedDoor,
            };
        }),
    );

    return {
        ...game,
        gameMap: {
            ...gameMap,
            tiles: simulatedTiles,
        },
    };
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
