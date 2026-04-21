import { NotificationData } from '@app/interfaces/notification.interface';

export const MAP_LOADING_ERROR_MESSAGE: NotificationData = {
    title: 'LOADING ERROR',
    description: 'Unable to load levels. Please try again later.',
    level: 'error',
};

const GAME_OVER_TITLE = 'GAME OVER';
const COMBAT_END_TITLE = 'COMBAT ENDED';

export const buildGameOverClassicReasonMessage = (winnerName: string): string => `Game over: ${winnerName} reached 3 wins.`;
export const buildGameOverCTFReasonMessage = (winnerName: string): string =>
    `Game over: ${winnerName} brought the flag to their start point.`;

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
    description: 'The game is over.',
    level: 'info',
};

export const buildCombatEndMessage = (message: string): NotificationData => ({
    title: COMBAT_END_TITLE,
    description: message,
    dismissable: true,
});
