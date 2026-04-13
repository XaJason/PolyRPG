import { VirtualPlayerType } from '../enum/virtual-player-type.enum';
import { GameMap } from './game-map.interface';
import { Player, PlayerInfo } from './player.interface';

export type FlagTransferDirection = 'offer' | 'request';

export interface PendingFlagTransfer {
    initiatorName: string;
    targetName: string;
    direction: FlagTransferDirection;
}

export interface CreateGameRequest {
    playerInfo: PlayerInfo;
    gameMapId: string;
}

export interface AddVirtualPlayerRequest {
    virtualPlayerType: VirtualPlayerType;
}

export interface GameInfo {
    id: string;
    isStarted: boolean;
    players: Player[];
    maxPlayers: number;
    minPlayers: number;
    gameMap: GameMap;
    startedAtMs?: number;
    endedAtMs?: number;
}

export interface GameStats {
    durationInSeconds: number;
    usedSanctuariesPercentage: number;
    usedDoorsPercentage: number;
    flagHoldersCount: number;
    globalVisitedTilesPercentage: number;
}

export interface Game extends GameInfo {
    debugMode: boolean;
    currentPlayerIndex: number;
    turnOrder: string[];
    stats: GameStats;
    pendingFlagTransfer?: PendingFlagTransfer | null;
}
