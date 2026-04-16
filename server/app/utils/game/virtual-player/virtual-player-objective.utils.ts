import { VirtualObjectiveMode } from '@app/enum/virtual-objective-mode.enum';
import type { VirtualObjective } from '@app/game/interfaces/virtual-player/virtual-player-objective.interface';
import { computeWeightedPathCost, findNearestFreeCoordinate, getManhattanDistance } from '@app/utils/game/game-virtual-player-path.utils';
import { isTileOccupied } from '@app/utils/game/game.utils';
import { isAggressiveVirtualPlayer } from '@app/utils/game/virtual-player/virtual-player-type.utils';
import { MOVEMENTS } from '@common/common.constants';
import { GameType } from '@common/enum/game-type.enum';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';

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

    const nearestEnemyContext: NearestEnemyContext = {
        game,
        player,
        playerPosition,
    };

    return findNearestEnemyWithWeightedDistance(nearestEnemyContext);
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
        const adjacentEnemy = game.players.find((candidate) => isEnemyAtCoordinate({ game, player, candidate, coordinate: adjacentCoordinate }));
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
        return resolveReturnFlagObjective(game, player);
    }

    const enemyFlagHolder = findEnemyFlagHolder(game, player);
    if (enemyFlagHolder && !player.state.hasFlag) {
        return resolveEnemyHolderObjective(game, player, enemyFlagHolder);
    }

    const flagCoordinate = findFlagCoordinate(game);
    if (!flagCoordinate) {
        return null;
    }

    return { mode: VirtualObjectiveMode.CaptureFlag, target: flagCoordinate, shouldHoldPosition: false };
}

function resolveEnemyHolderObjective(game: Game, player: Player, enemyFlagHolder: Player): VirtualObjective {
    if (isAggressiveVirtualPlayer(player)) {
        return { mode: VirtualObjectiveMode.ChaseFlagHolder, target: enemyFlagHolder.state.position ?? null, shouldHoldPosition: false };
    }

    const holderStartingPoint = enemyFlagHolder.state.startingPoint ?? enemyFlagHolder.state.position;
    if (!holderStartingPoint) {
        return { mode: VirtualObjectiveMode.EngageEnemy, target: enemyFlagHolder.state.position ?? null, shouldHoldPosition: false };
    }

    const occupied = isTileOccupied(holderStartingPoint, {
        players: game.players,
        excludePlayerId: player.id,
        ignorePlayersWhoLeft: true,
    });
    const nearestFreeInterceptTarget = occupied ? findNearestFreeCoordinate(game, holderStartingPoint, player.id) : holderStartingPoint;
    if (!nearestFreeInterceptTarget) {
        return { mode: VirtualObjectiveMode.EngageEnemy, target: enemyFlagHolder.state.position ?? null, shouldHoldPosition: false };
    }

    return {
        mode: VirtualObjectiveMode.DefensiveIntercept,
        target: nearestFreeInterceptTarget,
        shouldHoldPosition: !!player.state.position && areCoordinatesEqual(player.state.position, nearestFreeInterceptTarget),
    };
}

function resolveReturnFlagObjective(game: Game, player: Player): VirtualObjective {
    const startingPoint = player.state.startingPoint;
    if (!startingPoint) {
        return { mode: VirtualObjectiveMode.EngageEnemy, target: findNearestEnemy(game, player)?.state.position ?? null, shouldHoldPosition: false };
    }

    const startingPointOccupied = isTileOccupied(startingPoint, {
        players: game.players,
        excludePlayerId: player.id,
        ignorePlayersWhoLeft: true,
    });
    const nearestFreeReturnTarget = startingPointOccupied ? findNearestFreeCoordinate(game, startingPoint, player.id) : startingPoint;

    return {
        mode: VirtualObjectiveMode.ReturnFlag,
        target: nearestFreeReturnTarget ?? startingPoint,
        shouldHoldPosition: false,
    };
}

function resolveDefaultObjective(game: Game, player: Player): VirtualObjective {
    const nearestEnemy = findNearestEnemy(game, player);
    return { mode: VirtualObjectiveMode.EngageEnemy, target: nearestEnemy?.state.position ?? null, shouldHoldPosition: false };
}

function isEnemyFlagHolder(game: Game, player: Player, candidate: Player): boolean {
    if (!candidate.state.hasFlag || candidate.state.hasLeftGame) {
        return false;
    }

    return isEnemyPlayer(game, player, candidate);
}

function isEnemyAtCoordinate(context: EnemyCoordinateContext): boolean {
    const { game, player, candidate, coordinate } = context;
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
    const gameMap = game.gameMap;
    const mapTiles = gameMap.tiles;
    const row = mapTiles[coordinate.x];
    const tile = row?.[coordinate.y];
    return tile?.object;
}

interface NearestEnemyContext {
    game: Game;
    player: Player;
    playerPosition: Coordinate;
}

interface EnemyDistanceCandidate {
    enemy: Player;
    weightedDistance: number;
    manhattanDistance: number;
}

interface EnemyCoordinateContext {
    game: Game;
    player: Player;
    candidate: Player;
    coordinate: Coordinate;
}

interface EnemyDistanceBuildContext {
    game: Game;
    player: Player;
    playerPosition: Coordinate;
    enemy: Player;
}

function findNearestEnemyWithWeightedDistance(nearestEnemyContext: NearestEnemyContext): Player | null {
    const { game, player, playerPosition } = nearestEnemyContext;

    const candidates = game.players
        .filter((candidate) => isEnemyPlayer(game, player, candidate) && !!candidate.state.position)
        .map((enemy) => buildEnemyDistanceCandidate({ game, player, playerPosition, enemy }));

    candidates.sort((left, right) => compareEnemyDistanceCandidate(left, right));
    return candidates[0]?.enemy ?? null;
}

function buildEnemyDistanceCandidate(context: EnemyDistanceBuildContext): EnemyDistanceCandidate {
    const { game, player, playerPosition, enemy } = context;
    const enemyPosition = enemy.state.position;
    if (!enemyPosition) {
        return {
            enemy,
            weightedDistance: Number.POSITIVE_INFINITY,
            manhattanDistance: Number.POSITIVE_INFINITY,
        };
    }

    const weightedDistance =
        computeWeightedPathCost(game, playerPosition, {
            target: enemyPosition,
            options: {
                excludePlayerId: player.id,
                allowOccupiedTarget: true,
            },
        }) ?? Number.POSITIVE_INFINITY;

    return {
        enemy,
        weightedDistance,
        manhattanDistance: getManhattanDistance(playerPosition, enemyPosition),
    };
}

function compareEnemyDistanceCandidate(left: EnemyDistanceCandidate, right: EnemyDistanceCandidate): number {
    if (left.weightedDistance !== right.weightedDistance) {
        return left.weightedDistance - right.weightedDistance;
    }

    return left.manhattanDistance - right.manhattanDistance;
}
