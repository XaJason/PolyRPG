import { FullGame, RuntimeGameState } from '@app/model/schema/full-game.interface';
import { isTerrainPassable } from '@app/utils/game/game.utils';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Player, PlayerStats } from '@common/interface/player.interface';

interface MapTotals {
    traversableCount: number;
    sanctuaryCount: number;
    doorCount: number;
}

const PERCENTAGE_FACTOR = 100;
const TRACKED_PLAYER_STAT_KEYS: readonly (keyof PlayerStats)[] = [
    'numberOfTurns',
    'numberOfBattles',
    'numberOfBattlesWon',
    'numberOfBattlesLost',
    'totalHealthLost',
    'totalDamageDealt',
    'visitedTilesPercentage',
];
const DEFAULT_PLAYER_TRACKED_STATS: Readonly<PlayerStats> = {
    numberOfTurns: 0,
    numberOfBattles: 0,
    numberOfBattlesWon: 0,
    numberOfBattlesLost: 0,
    totalHealthLost: 0,
    totalDamageDealt: 0,
    visitedTilesPercentage: 0,
};

function keyOf(pos: Coordinate): string {
    return `${pos.x},${pos.y}`;
}

function initializeGameStatsIfMissing(game: FullGame): void {
    if (game.stats) return;

    game.stats = {
        durationInSeconds: 0,
        usedSanctuariesPercentage: 0,
        usedDoorsPercentage: 0,
        flagHoldersCount: 0,
        globalVisitedTilesPercentage: 0,
    };
}

function initializeRuntimeStateIfMissing(game: FullGame): RuntimeGameState {
    if (!game.runtimeGameState) {
        game.runtimeGameState = {
            totalTraversableTiles: 0,
            visitedTilesByPlayer: new Map(),
            globalVisitedTiles: new Set(),
            totalSanctuaries: 0,
            usedSanctuaryOrigins: new Set(),
            totalDoors: 0,
            manipulatedDoorPositions: new Set(),
            distinctFlagHolderIds: new Set(),
        };
    }

    const runtimeState = game.runtimeGameState;
    if (!Number.isFinite(runtimeState.totalTraversableTiles)) runtimeState.totalTraversableTiles = 0;
    if (!runtimeState.visitedTilesByPlayer) runtimeState.visitedTilesByPlayer = new Map();
    if (!runtimeState.globalVisitedTiles) runtimeState.globalVisitedTiles = new Set();
    if (!Number.isFinite(runtimeState.totalSanctuaries)) runtimeState.totalSanctuaries = 0;
    if (!runtimeState.usedSanctuaryOrigins) runtimeState.usedSanctuaryOrigins = new Set();
    if (!Number.isFinite(runtimeState.totalDoors)) runtimeState.totalDoors = 0;
    if (!runtimeState.manipulatedDoorPositions) runtimeState.manipulatedDoorPositions = new Set();
    if (!runtimeState.distinctFlagHolderIds) runtimeState.distinctFlagHolderIds = new Set();

    return runtimeState;
}

function hasComputedMapTotals(game: FullGame): boolean {
    return (
        typeof game.runtimeGameState?.totalTraversableTiles === 'number' &&
        typeof game.runtimeGameState?.totalSanctuaries === 'number' &&
        typeof game.runtimeGameState?.totalDoors === 'number'
    );
}

function isDoorTerrain(terrainType: MapTerrainType): boolean {
    return terrainType === MapTerrainType.ClosedDoor || terrainType === MapTerrainType.OpenDoor;
}

function computeMapTotals(game: FullGame): MapTotals {
    const tiles = game.gameMap.tiles;
    let traversableCount = 0;
    let doorCount = 0;
    const sanctuaryOrigins = new Set<string>();

    for (let x = 0; x < tiles.length; x++) {
        for (let y = 0; y < tiles[x].length; y++) {
            const tile = tiles[x][y];
            if (isTerrainPassable(tile.terrainType)) traversableCount++;
            if (isDoorTerrain(tile.terrainType)) doorCount++;

            const object = tile.object;
            const isSanctuary = object?.type === MapObjectType.CombatSanctuary || object?.type === MapObjectType.HealthSanctuary;
            if (!isSanctuary) continue;

            const origin = object.origin ?? { x, y };
            sanctuaryOrigins.add(keyOf(origin));
        }
    }

    return {
        traversableCount,
        sanctuaryCount: sanctuaryOrigins.size,
        doorCount,
    };
}

export function ensureRuntimeStatsInitialized(game: FullGame): void {
    initializeGameStatsIfMissing(game);
    const runtimeState = initializeRuntimeStateIfMissing(game);
    if (hasComputedMapTotals(game)) return;

    const { traversableCount, sanctuaryCount, doorCount } = computeMapTotals(game);
    runtimeState.totalTraversableTiles = traversableCount;
    runtimeState.totalSanctuaries = sanctuaryCount;
    runtimeState.totalDoors = doorCount;
}

export function ensurePlayerTrackedStatsInitialized(player: Player): void {
    for (const key of TRACKED_PLAYER_STAT_KEYS) {
        if (!Number.isFinite(player.stats[key])) {
            player.stats[key] = DEFAULT_PLAYER_TRACKED_STATS[key];
        }
    }
}

export function markVisitedTile(game: FullGame, player: Player, position?: Coordinate): void {
    if (!position) return;
    ensureRuntimeStatsInitialized(game);
    const runtimeState = initializeRuntimeStateIfMissing(game);

    const total = runtimeState.totalTraversableTiles;
    const tileKey = keyOf(position);

    let set = runtimeState.visitedTilesByPlayer.get(player.id);
    if (!set) {
        set = new Set<string>();
        runtimeState.visitedTilesByPlayer.set(player.id, set);
    }
    set.add(tileKey);
    runtimeState.globalVisitedTiles.add(tileKey);

    const playerVisited = set.size;
    const globalVisited = runtimeState.globalVisitedTiles.size;

    player.stats.visitedTilesPercentage = total > 0 ? (playerVisited / total) * PERCENTAGE_FACTOR : 0;
    game.stats.globalVisitedTilesPercentage = total > 0 ? (globalVisited / total) * PERCENTAGE_FACTOR : 0;
}

export function markSanctuaryUsed(game: FullGame, sanctuaryOrigin: Coordinate): void {
    ensureRuntimeStatsInitialized(game);
    const runtimeState = initializeRuntimeStateIfMissing(game);

    const total = runtimeState.totalSanctuaries ?? 0;
    runtimeState.usedSanctuaryOrigins.add(keyOf(sanctuaryOrigin));
    const used = runtimeState.usedSanctuaryOrigins.size;

    game.stats.usedSanctuariesPercentage = total > 0 ? (used / total) * PERCENTAGE_FACTOR : 0;
}

export function markDoorManipulated(game: FullGame, doorPosition: Coordinate): void {
    ensureRuntimeStatsInitialized(game);
    const runtimeState = initializeRuntimeStateIfMissing(game);

    const total = runtimeState.totalDoors ?? 0;
    runtimeState.manipulatedDoorPositions.add(keyOf(doorPosition));
    const manipulated = runtimeState.manipulatedDoorPositions.size;

    game.stats.usedDoorsPercentage = total > 0 ? (manipulated / total) * PERCENTAGE_FACTOR : 0;
}

export function recordFlagHolder(game: FullGame, playerId: string): void {
    ensureRuntimeStatsInitialized(game);
    const runtimeState = initializeRuntimeStateIfMissing(game);
    runtimeState.distinctFlagHolderIds.add(playerId);
    game.stats.flagHoldersCount = runtimeState.distinctFlagHolderIds.size;
}
