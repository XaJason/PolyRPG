import { findNearestTile, isFreeForRespawn } from '@app/services/game/shared/game-nearest-tile.utils';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';

export function findRespawnPosition(player: Player, game: Game): Coordinate {
    const startPoint = player.state.startingPoint;
    if (!startPoint) return player.state.position;

    return (
        findNearestTile(startPoint, game.gameMap.tiles, (tile, position) => isFreeForRespawn(tile, position, game.players, player.id)) ?? {
            ...startPoint,
        }
    );
}

export function respawnPlayer(player: Player, game: Game): void {
    player.state.position = findRespawnPosition(player, game);
    player.state.remainingHealth = player.specs.health;
}
