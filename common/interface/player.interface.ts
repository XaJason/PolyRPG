import { GameStyle } from '@common/enum/game-style.enum';
import { Coordinate } from './coordinate.interface';

export interface PlayerStats {
    health: number;
    speed: number;
    attack: number;
    defense: number;
    style: GameStyle;
}

export interface PlayerInfo {
    id: string;
    avatarIndex: number;
    name: string;
    stats: PlayerStats;
}

export interface PlayerState {
    remainingHealth: number;
    remainingMoves: number;
    remainingActions: number;
    numberOfBattlesWon: number;
    position?: Coordinate;
    startingPoint?: Coordinate;
    hasLeftGame?: boolean;
}

export interface Player extends PlayerInfo {
    state: PlayerState;
    readonly isHost: boolean;
}
