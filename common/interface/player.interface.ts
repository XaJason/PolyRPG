import { GameStyle } from '@common/enum/game-style.enum';
import { VirtualPlayerType } from '@common/enum/virtual-player-type.enum';
import { Coordinate } from './coordinate.interface';

export type TeamNumber = 0 | 1;

export interface PlayerSpecs {
    health: number;
    speed: number;
    attack: number;
    defense: number;
    style: GameStyle;
}

export interface PlayerStats {
    numberOfTurns: number;
    numberOfBattles: number;
    numberOfBattlesWon: number;
    numberOfBattlesLost: number;
    totalHealthLost: number;
    totalDamageDealt: number;
    visitedTilesPercentage: number;
}

export interface CombatSanctuaryBonus {
    isActive: boolean;
    value: number;
    turnsRemaining: number;
}

export interface PlayerInfo {
    id: string;
    avatarIndex: number;
    name: string;
    specs: PlayerSpecs;
    stats: PlayerStats;
    isVirtual: boolean;
    virtualPlayerType?: VirtualPlayerType;
}

export interface PlayerState {
    remainingHealth: number;
    remainingMoves: number;
    remainingActions: number;
    numberOfBattlesWon: number;
    position?: Coordinate;
    startingPoint?: Coordinate;
    hasLeftGame?: boolean;
    hasFlag: boolean;
    combatSanctuaryBonus?: CombatSanctuaryBonus;
}

export interface Player extends PlayerInfo {
    state: PlayerState;
    readonly isHost: boolean;
    team?: TeamNumber;
}
