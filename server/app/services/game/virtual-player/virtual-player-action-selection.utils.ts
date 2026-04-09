import { SANCTUARY_HEAL_PER_STACK } from '@app/constants/game-sanctuary.constants';
import { findEnemyFlagHolder } from '@app/services/game/virtual-player/virtual-player-objective.utils';
import { resolveTargetPlayer } from '@app/utils/game/game-combat-targeting.utils';
import { getTargetPosition } from '@app/utils/game/game-movement.utils';
import { isTileOccupied } from '@app/utils/game/game.utils';
import { ACTIONABLE_DIRECTIONS } from '@common/constants';
import { Direction } from '@common/enum/direction.enum';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { SanctuaryInteractionMode } from '@common/enum/sanctuary-interaction-mode.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { VirtualAction } from '@common/interface/virtual-player-action.interface';

interface AdjacentEnemyOption {
    direction: Direction;
    player: Player;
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

export function isDoorToggleCandidate(game: Game, player: Player, targetPosition: Coordinate): boolean {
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

function compareEnemyPriority(left: AdjacentEnemyOption, right: AdjacentEnemyOption, flagHolderId?: string): number {
    const leftFlagPriority = left.player.id === flagHolderId ? 1 : 0;
    const rightFlagPriority = right.player.id === flagHolderId ? 1 : 0;
    if (leftFlagPriority !== rightFlagPriority) {
        return rightFlagPriority - leftFlagPriority;
    }

    const leftRemainingHealth = left.player.state.remainingHealth;
    const rightRemainingHealth = right.player.state.remainingHealth;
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
