import { GameStyle } from '../enum/game-style.enum';

export interface PlayerStats {
    health: number;
    speed: number;
    attack: number;
    defense: number;
}

export interface PlayerInfo {
    stats: PlayerStats;
    avatarNumber: number | null;
    style: GameStyle | null;
    name: string;
}

export type BonusAttribute = 'health' | 'speed' | 'attack' | 'defense';
