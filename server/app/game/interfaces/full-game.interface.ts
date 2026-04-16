import { Game } from '@common/interface/game.interface';

export interface RuntimeGameState {
    totalTraversableTiles?: number;
    visitedTilesByPlayer?: Map<string, Set<string>>;
    globalVisitedTiles?: Set<string>;
    totalSanctuaries?: number;
    usedSanctuaryOrigins?: Set<string>;
    totalDoors?: number;
    manipulatedDoorPositions?: Set<string>;
    distinctFlagHolderIds?: Set<string>;
}

export interface FullGame extends Game {
    previewImage: string;
    selectedAvatars: Set<number>;

    // Server-only runtime stats (not exposed in GameDto)
    runtimeGameState?: RuntimeGameState;
}
