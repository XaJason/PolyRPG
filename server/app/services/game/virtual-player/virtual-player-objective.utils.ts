import { findNearestFreeCoordinate, getManhattanDistance } from '@app/utils/game/game-virtual-player-path.utils';
import { isTileOccupied } from '@app/utils/game/game.utils';
import { MOVEMENTS } from '@common/constants';
import { GameStyle } from '@common/enum/game-style.enum';
import { GameType } from '@common/enum/game-type.enum';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';

export type VirtualObjectiveMode = 'return-flag' | 'chase-flag-holder' | 'defensive-intercept' | 'capture-flag' | 'engage-enemy';

export interface VirtualObjective {
    mode: VirtualObjectiveMode;
    target: Coordinate | null;
    shouldHoldPosition: boolean;
}

export function resolveVirtualObjective(game: Game, player: Player): VirtualObjective {
    if (game.gameMap.gameType !== GameType.Ctf) {
        return resolveDefaultObjective(game, player);
    }

    const ctfObjective = resolveCtfObjective(game, player);
    if (ctfObjective) {
        return ctfObjective;
    }

    return resolveDefaultObjective(game, player);
}

export function findEnemyFlagHolder(game: Game, player: Player): Player | null {
    return game.players.find((candidate) => isEnemyFlagHolder(game, player, candidate)) ?? null;
}

export function findNearestEnemy(game: Game, player: Player): Player | null {
    const playerPosition = player.state.position;
    if (!playerPosition) {
        return null;
    }

    const enemies = game.players.filter((candidate) => isEnemyPlayer(game, player, candidate) && !!candidate.state.position);
    enemies.sort((left, right) => {
        const leftPosition = left.state.position;
        const rightPosition = right.state.position;
        if (!leftPosition || !rightPosition) {
            return 0;
        }

        const leftDistance = getManhattanDistance(playerPosition, leftPosition);
        const rightDistance = getManhattanDistance(playerPosition, rightPosition);
        return leftDistance - rightDistance;
    });

    return enemies[0] ?? null;
}

export function isEnemyPlayer(game: Game, player: Player, candidate: Player): boolean {
    if (candidate.id === player.id || candidate.state.hasLeftGame) {
        return false;
    }

    if (game.gameMap.gameType !== GameType.Ctf) {
        return true;
    }

    if (player.team === undefined || candidate.team === undefined) {
        return true;
    }

    return player.team !== candidate.team;
}

export function countAdjacentEnemies(game: Game, player: Player, position: Coordinate): number {
    let enemyCount = 0;

    for (const movement of Object.values(MOVEMENTS)) {
        const adjacentCoordinate = { x: position.x + movement.x, y: position.y + movement.y };
        const adjacentEnemy = game.players.find((candidate) => isEnemyAtCoordinate(game, player, candidate, adjacentCoordinate));
        if (adjacentEnemy) {
            enemyCount++;
        }
    }

    return enemyCount;
}

export function isFlagAt(game: Game, coordinate: Coordinate): boolean {
    const mapObject = getMapObjectAtCoordinate(game, coordinate);
    return mapObject?.type === MapObjectType.Flag;
}

export function areCoordinatesEqual(first: Coordinate, second: Coordinate): boolean {
    return first.x === second.x && first.y === second.y;
}

function resolveCtfObjective(game: Game, player: Player): VirtualObjective | null {
    if (player.state.hasFlag && player.state.startingPoint) {
        return { mode: 'return-flag', target: player.state.startingPoint, shouldHoldPosition: false };
    }

    const enemyFlagHolder = findEnemyFlagHolder(game, player);
    if (enemyFlagHolder && !player.state.hasFlag) {
        return resolveEnemyHolderObjective(game, player, enemyFlagHolder);
    }

    const flagCoordinate = findFlagCoordinate(game);
    if (!flagCoordinate) {
        return null;
    }

    return { mode: 'capture-flag', target: flagCoordinate, shouldHoldPosition: false };
}

function resolveEnemyHolderObjective(game: Game, player: Player, enemyFlagHolder: Player): VirtualObjective {
    if (player.specs.style === GameStyle.Offensive) {
        return { mode: 'chase-flag-holder', target: enemyFlagHolder.state.position ?? null, shouldHoldPosition: false };
    }

    const holderStartingPoint = enemyFlagHolder.state.startingPoint ?? enemyFlagHolder.state.position;
    if (!holderStartingPoint) {
        return { mode: 'engage-enemy', target: enemyFlagHolder.state.position ?? null, shouldHoldPosition: false };
    }

    const occupied = isTileOccupied(holderStartingPoint, {
        players: game.players,
        excludePlayerId: player.id,
        ignorePlayersWhoLeft: true,
    });
    const interceptTarget = occupied ? (findNearestFreeCoordinate(game, holderStartingPoint, player.id) ?? holderStartingPoint) : holderStartingPoint;

    return {
        mode: 'defensive-intercept',
        target: interceptTarget,
        shouldHoldPosition: !!player.state.position && areCoordinatesEqual(player.state.position, interceptTarget),
    };
}

function resolveDefaultObjective(game: Game, player: Player): VirtualObjective {
    const nearestEnemy = findNearestEnemy(game, player);
    return { mode: 'engage-enemy', target: nearestEnemy?.state.position ?? null, shouldHoldPosition: false };
}

function isEnemyFlagHolder(game: Game, player: Player, candidate: Player): boolean {
    if (!candidate.state.hasFlag || candidate.state.hasLeftGame) {
        return false;
    }

    return isEnemyPlayer(game, player, candidate);
}

function isEnemyAtCoordinate(game: Game, player: Player, candidate: Player, coordinate: Coordinate): boolean {
    const candidatePosition = candidate.state.position;
    if (!candidatePosition || candidate.state.hasLeftGame) {
        return false;
    }

    const isCoordinateMatch = candidatePosition.x === coordinate.x && candidatePosition.y === coordinate.y;
    if (!isCoordinateMatch) {
        return false;
    }

    return isEnemyPlayer(game, player, candidate);
}

function findFlagCoordinate(game: Game): Coordinate | null {
    const tiles = game.gameMap.tiles;
    for (let rowIndex = 0; rowIndex < tiles.length; rowIndex++) {
        const rowTiles = tiles[rowIndex];
        for (let columnIndex = 0; columnIndex < rowTiles.length; columnIndex++) {
            if (rowTiles[columnIndex].object?.type === MapObjectType.Flag) {
                return { x: rowIndex, y: columnIndex };
            }
        }
    }

    return null;
}

function getMapObjectAtCoordinate(game: Game, coordinate: Coordinate) {
    const row = game.gameMap.tiles[coordinate.x];
    const tile = row?.[coordinate.y];
    return tile?.object;
}
