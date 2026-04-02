export const POSTURE_BOOST = 2;
export const ICE_MALUS = 2;

export const COMBAT_WIN_MESSAGE = 'Vous avez gagné le combat!';
export const buildCombatLossMessage = (winnerName: string): string => `${winnerName} a gagné le combat.`;
export const COMBAT_TIE_MESSAGE = `Votre combat s'est terminé en égalité.`;
export const COMBAT_ADVERSARY_LEFT_MESSAGE = 'Vous avez gagné le combat, car votre adversaire a quitté la partie.';
