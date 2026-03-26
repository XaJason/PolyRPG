export const END_STATS_TAB = {
    chat: 'chat',
    journal: 'journal',
} as const;

export type EndStatsTab = (typeof END_STATS_TAB)[keyof typeof END_STATS_TAB];

export const SORT_DIRECTION = {
    asc: 'asc',
    desc: 'desc',
} as const;

export type SortDirection = (typeof SORT_DIRECTION)[keyof typeof SORT_DIRECTION];

export const PLAYER_STATS_COLUMN = {
    name: 'name',
    hasLeftGame: 'hasLeftGame',
    combats: 'combats',
    wins: 'wins',
    defeats: 'defeats',
    healthLost: 'healthLost',
    damageDealt: 'damageDealt',
    visitedTerrainPercentage: 'visitedTerrainPercentage',
} as const;

export type PlayerStatsColumn = (typeof PLAYER_STATS_COLUMN)[keyof typeof PLAYER_STATS_COLUMN];

export const SORT_ICON = {
    none: 'unfold_more',
    asc: 'arrow_upward',
    desc: 'arrow_downward',
} as const;

export const HOME_BUTTON_ICON = 'door_open';
export const FRENCH_LOCALE = 'fr';
