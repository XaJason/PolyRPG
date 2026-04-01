export const POSTURE_SELECTION_TIMEOUT_DELAY = 10;
export const SECOND_INTERVAL_MS = 1000;
export const BIG_DIE = 6;
export const SMALL_DIE = 4;
export const POSTURE_BOOST = 2;
export const ICE_MALUS = 2;

export const COMBAT_WIN_MESSAGE = 'Vous avez gagné le combat!';
export const buildCombatLossMessage = (winnerName: string): string => `${winnerName} a gagné le combat.`;
export const COMBAT_TIE_MESSAGE = `Votre combat s'est terminé en égalité.`;
