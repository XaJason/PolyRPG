export const POSTURE_BOOST = 2;
export const ICE_MALUS = 2;

export const COMBAT_WIN_MESSAGE = 'You won the combat!';
export const buildCombatLossMessage = (winnerName: string): string => `${winnerName} won the combat.`;
export const COMBAT_TIE_MESSAGE = `Your combat ended in a tie.`;
export const COMBAT_ADVERSARY_LEFT_MESSAGE = 'You won the combat because your opponent left the game.';
