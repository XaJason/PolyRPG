export const MAP_LOADING_ERROR_MESSAGE = 'Impossible de charger les niveaux. Veuillez réessayer plus tard.';
export const buildGameOverClassicReasonMessage = (winnerName: string): string => `Partie terminée: ${winnerName} a atteint 3 victoires.`;
export const buildGameOverCTFReasonMessage = (winnerName: string): string =>
    `Partie terminée: ${winnerName} a amené le drapeau à son point de départ.`;
