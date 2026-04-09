import { NotificationData } from '@app/interfaces/notification.interface';

export const buildAdminErrorNotification = (message: string): NotificationData => ({
    title: "ERREUR D'ADMINISTRATION",
    description: message,
    level: 'error',
});

export const GAME_ALREADY_DELETED_MESSAGE = buildAdminErrorNotification('Ce jeu a déjà été supprimé par un autre utilisateur.');
export const WEB_SOCKET_ERROR_MESSAGE = buildAdminErrorNotification('Impossible de charger la liste des parties en temps réel. Veuillez réessayer.');
export const VISIBILITY_CHANGE_ERROR_MESSAGE = buildAdminErrorNotification('Impossible de modifier la visibilité du niveau. Veuillez réessayer.');
