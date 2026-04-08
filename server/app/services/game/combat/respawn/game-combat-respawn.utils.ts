import { isOutOfBounds } from '@app/services/game/shared/game-movement.utils';
import { getTileMovementCost, isCoordinatePassableByTerrain, isTileOccupied } from '@app/services/game/shared/game.utils';
import { MOVEMENTS } from '@common/constants';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';

interface RespawnSearchState {
    queue: Coordinate[];
    visited: Set<string>;
    ignoredPlayerId: string;
}

export function findRespawnPosition(player: Player, game: Game): Coordinate {
    const startPoint = player.state.startingPoint;
    if (!startPoint) return player.state.position;

    if (isCoordinateAvailable(startPoint, game, player.id)) {
        return { ...startPoint };
    }

    return findNearestAvailableCoordinate(startPoint, game, player.id) ?? { ...startPoint };
}

export function respawnPlayer(player: Player, game: Game): void {
    player.state.position = findRespawnPosition(player, game);
    player.state.remainingHealth = player.specs.health;
}

function findNearestAvailableCoordinate(start: Coordinate, game: Game, ignoredPlayerId: string): Coordinate | null {
    const state: RespawnSearchState = {
        queue: [{ ...start }],
        visited: new Set<string>([`${start.x},${start.y}`]),
        ignoredPlayerId,
    };

    while (state.queue.length > 0) {
        const current = state.queue.shift();
        if (!current) break;

        const result = visitRespawnNeighbors(current, game, state);
        if (result) return result;
    }

    return null;
}

function visitRespawnNeighbors(current: Coordinate, game: Game, state: RespawnSearchState): Coordinate | null {
    const tiles = game.gameMap.tiles;
    const rows = tiles.length;
    const cols = tiles[0].length;

    for (const direction of Object.values(MOVEMENTS)) {
        const neighbor: Coordinate = { x: current.x + direction.x, y: current.y + direction.y };
        if (isOutOfBounds(neighbor, rows, cols)) continue;

        const key = `${neighbor.x},${neighbor.y}`;
        if (state.visited.has(key)) continue;
        state.visited.add(key);

        if (isCoordinateAvailable(neighbor, game, state.ignoredPlayerId)) return { ...neighbor };
        if (isCoordinatePassableByTerrain(game, neighbor)) state.queue.push(neighbor);
    }

    return null;
}

function isCoordinateAvailable(coordinate: Coordinate, game: Game, ignoredPlayerId: string): boolean {
    if (getTileMovementCost(game, coordinate) === -1) {
        return false;
    }

    return !isTileOccupied(coordinate, { players: game.players, excludePlayerId: ignoredPlayerId });
}
