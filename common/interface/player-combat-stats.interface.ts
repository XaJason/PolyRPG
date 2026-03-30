export interface PlayerCombatInfo {
    playerId: string;
    attackBaseValue: number;
    attackDieValue: number;
    attackPostureBonus: number
    defenseBaseValue: number;
    defenseDieValue: number;
    defensePostureBonus: number;
    iceMalus: number;
    damageDealt: number;
}
