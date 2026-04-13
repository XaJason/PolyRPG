import { GamePageUtils } from '@app/utils/game-page.utils';
import { TILE_MOVEMENT_COST } from '@common/common.constants';
import { Coordinate } from '@common/interface/coordinate.interface';
import { GameMap } from '@common/interface/game-map.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';

export function isOutOfBounds(position: Coordinate, map: GameMap): boolean {
    const rows = map.tiles.length;
    const cols = map.tiles[0]?.length ?? 0;
    const outOfHorizontalBounds = position.x < 0 || position.x >= rows;
    const outOfVerticalBounds = position.y < 0 || position.y >= cols;
    return outOfHorizontalBounds || outOfVerticalBounds;
}

export function isPlayerAtPosition(player: Player, position: Coordinate): boolean {
    return player.state.position?.x === position.x && player.state.position?.y === position.y;
}

export function isTileOccupied(position: Coordinate, players: Player[]): boolean {
    return players.some((player) => {
        return isPlayerAtPosition(player, position) && !player.state.hasLeftGame;
    });
}

export function isFreeTerrainTile(position: Coordinate, game: Game | null): boolean {
    const map = game?.gameMap;
    if (!map) return false;

    if (isOutOfBounds(position, map)) return false;

    const tile = GamePageUtils.getTileAt(map, position);
    if (!tile || tile.object) return false;
    if (TILE_MOVEMENT_COST[tile.terrainType] === -1) return false;

    return !isTileOccupied(position, game?.players ?? []);
}
