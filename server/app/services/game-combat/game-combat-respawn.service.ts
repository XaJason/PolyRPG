import { isOutOfBounds } from '@app/utils/location-helper.util';
import { MOVEMENTS, TILE_MOVEMENT_COST } from '@common/constants';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { Injectable } from '@nestjs/common';

interface RespawnSearchState {
    queue: Coordinate[];
    visited: Set<string>;
    ignoredPlayerId: string;
}

@Injectable()
export class GameCombatRespawnService {
    public findRespawnPosition(player: Player, game: Game): Coordinate {
        const start = player.state.startingPoint;
        if (!start) {
            return player.state.position;
        }

        if (this.isCoordinateAvailable(start, game, player.id)) {
            return { ...start };
        }

        return this.findNearestAvailableCoordinate(start, game, player.id) ?? { ...start };
    }

    private findNearestAvailableCoordinate(start: Coordinate, game: Game, ignoredPlayerId: string): Coordinate | null {
        const state: RespawnSearchState = {
            queue: [{ ...start }],
            visited: new Set<string>([`${start.x},${start.y}`]),
            ignoredPlayerId,
        };

        while (state.queue.length > 0) {
            const current = state.queue.shift();
            if (!current) break;

            const result = this.visitRespawnNeighbors(current, game, state);
            if (result) return result;
        }

        return null;
    }

    private visitRespawnNeighbors(current: Coordinate, game: Game, state: RespawnSearchState): Coordinate | null {
        const tiles = game.gameMap.tiles;
        const rows = tiles.length;
        const cols = tiles[0].length;

        for (const direction of Object.values(MOVEMENTS)) {
            const neighbor: Coordinate = { x: current.x + direction.x, y: current.y + direction.y };
            if (isOutOfBounds(neighbor, rows, cols)) continue;

            const key = `${neighbor.x},${neighbor.y}`;
            if (state.visited.has(key)) continue;
            state.visited.add(key);

            if (this.isCoordinateAvailable(neighbor, game, state.ignoredPlayerId)) return { ...neighbor };
            if (this.getCost(game, neighbor) !== -1) state.queue.push(neighbor);
        }

        return null;
    }

    private isCoordinateAvailable(coordinate: Coordinate, game: Game, ignoredPlayerId: string): boolean {
        if (this.getCost(game, coordinate) === -1) {
            return false;
        }

        return !game.players.some(
            (player) => player.id !== ignoredPlayerId && player.state.position?.x === coordinate.x && player.state.position?.y === coordinate.y,
        );
    }

    private getCost(game: Game, coordinate: Coordinate): number {
        const tiles = game.gameMap.tiles;
        return TILE_MOVEMENT_COST[tiles[coordinate.x][coordinate.y].terrainType];
    }
}
