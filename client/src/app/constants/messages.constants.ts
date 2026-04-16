import { NotificationData } from '@app/interfaces/notification.interface';

export const MAP_LOADING_ERROR_MESSAGE: NotificationData = {
    title: 'ERREUR DE CHARGEMENT',
    description: 'Impossible de charger les niveaux. Veuillez réessayer plus tard.',
    level: 'error',
};

const GAME_OVER_TITLE = 'PARTIE TERMINÉE';
const COMBAT_END_TITLE = 'COMBAT TERMINÉ';

export const buildGameOverClassicReasonMessage = (winnerName: string): string => `Partie terminée: ${winnerName} a atteint 3 victoires.`;
export const buildGameOverCTFReasonMessage = (winnerName: string): string =>
    `Partie terminée: ${winnerName} a amené le drapeau à son point de départ.`;

export const buildGameOverClassicMessage = (winnerName: string): NotificationData => ({
    title: GAME_OVER_TITLE,
    description: buildGameOverClassicReasonMessage(winnerName),
    level: 'info',
});

export const buildGameOverCTFMessage = (winnerName: string): NotificationData => ({
    title: GAME_OVER_TITLE,
    description: buildGameOverCTFReasonMessage(winnerName),
    level: 'info',
});

export const GAME_OVER_FALLBACK_MESSAGE: NotificationData = {
    title: GAME_OVER_TITLE,
    description: 'La partie est terminée.',
    level: 'info',
};

export const buildCombatEndMessage = (message: string): NotificationData => ({
    title: COMBAT_END_TITLE,
    description: message,
    dismissable: true,
});
