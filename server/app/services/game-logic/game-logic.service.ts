import { getStartingPositions } from '@app/utils/location-helper.util';
import { MOVEMENTS, RANDOM_PLAYER_SORTING_FACTOR, TILE_MOVEMENT_COST } from '@common/constants';
import { Direction } from '@common/enum/direction.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { Injectable } from '@nestjs/common';

interface PathQueueNode {
    cost: number;
    position: Coordinate;
}

interface TileInfo {
    terrainType: MapTerrainType;
    player: Player | null;
}

@Injectable()
export class GameLogicService {
    initializeTurnOrder(game: Game): void {
        const sortedTurnOrder = [...game.players].sort((a, b) => {
            const speedDiff = b.stats.speed - a.stats.speed;
            return speedDiff !== 0 ? speedDiff : Math.random() - RANDOM_PLAYER_SORTING_FACTOR;
        });
        game.turnOrder = sortedTurnOrder.map((player) => player.id);
        game.currentPlayerIndex = 0;
    }

    assignStartingPositions(game: Game): void {
        const availablePositions = getStartingPositions(game.gameMap);
        const shuffledPositions = availablePositions.sort(() => Math.random() - RANDOM_PLAYER_SORTING_FACTOR);

        for (let i = 0; i < game.players.length; i++) {
            game.players[i].state.startingPoint = shuffledPositions[i];
        }
    }

    playerMove(player: Player, direction: Direction, game: Game): boolean {
        if (player.state.remainingMoves) {
            const movement = MOVEMENTS[direction];
            const newPos = { x: player.state.position.x + movement.x, y: player.state.position.y + movement.y };
            if (this.computeReachableTiles(player, game).includes(newPos)) {
                player.state.position = newPos;
                return true;
            }
            return false;
        } else {
            return false;
        }
    }

    getTileInfo(coordinate: Coordinate, game: Game): TileInfo {
        const tile = game.gameMap.tiles[coordinate.x][coordinate.y];
        const occupyingPlayer = game.players.find((player) => player.state.position?.x === coordinate.x && player.state.position?.y === coordinate.y);
        return {
            terrainType: tile.terrainType,
            player: occupyingPlayer || null,
        };
    }

    playerAttack(attacker: Player, targetLocation: Coordinate, game: Game): boolean {
        const targetPlayer = this.getTarget(attacker, targetLocation, game);
        if (!targetPlayer) return false;
        attacker.state.numberOfBattlesWon++;
        targetPlayer.state.position = targetPlayer.state.startingPoint;
        return true;
    }

    getTarget(attacker: Player, targetLocation: Coordinate, game: Game): Player | null {
        const targetPlayer = game.players.find(
            (player) => player.state.position?.x === targetLocation.x && player.state.position?.y === targetLocation.y,
        );
        if (!targetPlayer || targetPlayer.id === attacker.id) return null;
        const attackDirection: Coordinate = {
            x: targetLocation.x - attacker.state.position.x,
            y: targetLocation.y - attacker.state.position.y,
        };
        if (Object.values(MOVEMENTS).includes(attackDirection)) return targetPlayer;
        return null;
    }

    // AI use declaration, implement Dijkstra's algorithm with a cost map to find the list
    // of reachable tiles during a player's turn
    private computeReachableTiles(player: Player, game: Game): Coordinate[] {
        const start = player.state.position;
        const remainingMoves = player.state.remainingMoves;
        const tiles = game.gameMap.tiles;
        const rows = tiles.length;
        const cols = tiles[0].length;

        // Just like we would with a graph, initialize the cost map with infinity everywhere except start
        const costMap: number[][] = Array.from({ length: rows }, () => Array(cols).fill(Infinity));
        costMap[start.x][start.y] = 0;

        const queue: PathQueueNode[] = [{ cost: 0, position: start }];
        const reachableTiles: Coordinate[] = [];

        while (queue.length > 0) {
            queue.sort((a, b) => a.cost - b.cost);
            const node = queue.shift();
            if (!node) break;
            const { cost, position } = node;

            // Ignore the current tile in the queue if we already have a lower cost to get to that tile
            if (cost > costMap[position.x][position.y]) continue;

            if (!(position.x === start.x && position.y === start.y)) reachableTiles.push({ ...position });

            // Check up down left right
            for (const direction of Object.values(MOVEMENTS)) {
                const neighbor: Coordinate = { x: position.x + direction.x, y: position.y + direction.y };

                if (neighbor.x < 0 || neighbor.x >= rows || neighbor.y < 0 || neighbor.y >= cols) continue;

                const terrainCost = TILE_MOVEMENT_COST[tiles[neighbor.x][neighbor.y].terrainType];
                const isOccupied = game.players.some(
                    (occupyingPlayer) =>
                        occupyingPlayer.id !== player.id &&
                        occupyingPlayer.state.position?.x === neighbor.x &&
                        occupyingPlayer.state.position?.y === neighbor.y,
                );

                // terrainCost === -1 if wall
                if (terrainCost === -1 || isOccupied) continue;

                const newCost = cost + terrainCost;
                if (newCost <= remainingMoves && newCost < costMap[neighbor.x][neighbor.y]) {
                    costMap[neighbor.x][neighbor.y] = newCost;
                    queue.push({ cost: newCost, position: neighbor });
                }
            }
        }
        return reachableTiles;
    }
}
