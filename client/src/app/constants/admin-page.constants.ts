import { NotificationData } from '@app/interfaces/notification.interface';

export const buildAdminErrorNotification = (message: string): NotificationData => ({
    title: 'ADMINISTRATION ERROR',
    description: message,
    level: 'error',
});

export const GAME_ALREADY_DELETED_MESSAGE = buildAdminErrorNotification('This game has already been deleted by another user.');
export const WEB_SOCKET_ERROR_MESSAGE = buildAdminErrorNotification('Unable to load the game list in real time. Please try again.');
export const VISIBILITY_CHANGE_ERROR_MESSAGE = buildAdminErrorNotification('Unable to change the level visibility. Please try again.');
