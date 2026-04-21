export const SANCTUARY_INTERACTION_ACTION_COST = 1;
export const SANCTUARY_HEAL_PER_STACK = 2;
export const SANCTUARY_COMBAT_BONUS_PER_STACK = 1;
// The current turn is counted in the logic, hence the need to set this constant to 3 instead of 2
export const SANCTUARY_COOLDOWN_TURNS = 3;
export const SANCTUARY_COMBAT_BONUS_TURNS = 2;
export const DOUBLE_OR_NOTHING_SUCCESS_RATE = 0.5;

export const buildHealthSanctuaryInteractionMessage = (hasWon: boolean, addedHealth: number): string => {
    if (hasWon) {
        return addedHealth > 0
            ? `You gained ${addedHealth} health point${addedHealth > 1 ? `s` : ''}!`
            : `You gained health points, but you are already at full health.`;
    } else {
        return `You did not gain any health points.`;
    }
};

export const buildCombatSanctuaryInteractionMessage = (hasWon: boolean): string =>
    hasWon ? `You gained an attack and defense bonus!` : `You did not gain any attack or defense bonus.`;
