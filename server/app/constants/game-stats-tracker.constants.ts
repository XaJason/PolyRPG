import { PlayerStats } from '@common/interface/player.interface';

export const PERCENTAGE_FACTOR = 100;

export const TRACKED_PLAYER_STAT_KEYS = [
    'numberOfTurns',
    'numberOfBattles',
    'numberOfBattlesWon',
    'numberOfBattlesLost',
    'totalHealthLost',
    'totalDamageDealt',
    'visitedTilesPercentage',
] as const satisfies readonly (keyof PlayerStats)[];

export const DEFAULT_PLAYER_TRACKED_STATS = {
    numberOfTurns: 0,
    numberOfBattles: 0,
    numberOfBattlesWon: 0,
    numberOfBattlesLost: 0,
    totalHealthLost: 0,
    totalDamageDealt: 0,
    visitedTilesPercentage: 0,
} as const satisfies Readonly<PlayerStats>;
