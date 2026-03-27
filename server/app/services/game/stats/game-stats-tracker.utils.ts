import { FullGame } from '@app/model/schema/full-game.interface';
import { isTerrainPassable } from '@app/services/game/shared/game.utils';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Player } from '@common/interface/player.interface';

const PERCENTAGE_FACTOR = 100;
const MILLISECONDS_PER_SECOND = 1000;

function keyOf(pos: Coordinate): string {
    return `${pos.x},${pos.y}`;
}

export function ensureRuntimeStatsInitialized(game: FullGame): void {
    if (!game.stats) {
        game.stats = {
            durationInSeconds: 0,
            usedSanctuariesPercentage: 0,
            usedDoorsPercentage: 0,
            flagHoldersCount: 0,
            globalVisitedTilesPercentage: 0,
        };
    }
    if (!game.visitedTilesByPlayer) game.visitedTilesByPlayer = new Map();
    if (!game.globalVisitedTiles) game.globalVisitedTiles = new Set();

    if (typeof game.totalTraversableTiles !== 'number') {
        const tiles = game.gameMap.tiles;
        let count = 0;
        for (const column of tiles) {
            for (const tile of column) {
                if (isTerrainPassable(tile.terrainType)) count++;
            }
        }
        game.totalTraversableTiles = count;
    }
}

export function ensurePlayerTrackedStatsInitialized(player: Player): void {
    const stats = player.stats as unknown as Record<string, unknown>;
    const defaults: Record<string, number> = {
        numberOfTurns: 0,
        numberOfBattles: 0,
        numberOfBattlesWon: 0,
        numberOfBattlesLost: 0,
        totalHealthLost: 0,
        totalDamageDealt: 0,
        visitedTilesPercentage: 0,
    };

    for (const [key, value] of Object.entries(defaults)) {
        if (typeof stats[key] !== 'number') {
            (player.stats as unknown as Record<string, unknown>)[key] = value;
        }
    }
}

export function markVisitedTile(game: FullGame, player: Player, position?: Coordinate): void {
    if (!position) return;
    ensureRuntimeStatsInitialized(game);
    ensurePlayerTrackedStatsInitialized(player);

    const total = game.totalTraversableTiles ?? 0;
    const tileKey = keyOf(position);

    if (!game.visitedTilesByPlayer) {
        game.visitedTilesByPlayer = new Map<string, Set<string>>();
    }
    let set = game.visitedTilesByPlayer.get(player.id);
    if (!set) {
        set = new Set<string>();
        game.visitedTilesByPlayer.set(player.id, set);
    }
    set.add(tileKey);
    if (!game.globalVisitedTiles) {
        game.globalVisitedTiles = new Set<string>();
    }
    game.globalVisitedTiles.add(tileKey);

    const playerVisited = set.size;
    const globalVisited = game.globalVisitedTiles.size;

    // Must stay integer to satisfy DTO validators (IsInt)
    player.stats.visitedTilesPercentage = total > 0 ? Math.round((playerVisited / total) * PERCENTAGE_FACTOR) : 0;
    game.stats.globalVisitedTilesPercentage = total > 0 ? Math.round((globalVisited / total) * PERCENTAGE_FACTOR) : 0;
}

export function refreshGameDuration(game: FullGame): void {
    if (!game.startedAtMs) return;
    game.stats.durationInSeconds = Math.max(0, Math.floor((Date.now() - game.startedAtMs) / MILLISECONDS_PER_SECOND));
}
