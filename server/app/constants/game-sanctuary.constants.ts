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
            ? `Vous avez gagné ${addedHealth} point${addedHealth > 1 ? `s` : ''} de vie!`
            : `Vous avez gagné des points de vie, mais vous avez déjà toutes vos vies.`;
    } else {
        return `Vous n'avez pas gagné de points de vie.`;
    }
};

export const buildCombatSanctuaryInteractionMessage = (hasWon: boolean): string =>
    hasWon ? `Vous avez gagné un bonus de +1 d'attaque et de défense!` : `Vous n'avez pas gagné de bonus d'attaque ou de défense.`;
