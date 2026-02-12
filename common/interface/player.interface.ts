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
    numberOfBattlesWon: number;
    isHost: boolean;
    stats: PlayerStats;
}
export interface Player extends PlayerInfo {
    startingPoint?: Coordinate;
    position?: Coordinate;
}
