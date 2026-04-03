import { Player } from './player.interface';

export interface PlayerCombatInfo {
    player: Player;
    attackDieValue: number;
    attackPostureBonus: number;
    defenseDieValue: number;
    defensePostureBonus: number;
    iceMalus: number;
    damageDealt: number;
    round: number;
}
