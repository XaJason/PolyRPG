import { NotificationData } from '@app/interfaces/notification.interface';

export const buildLobbyErrorMessage = (message: string): NotificationData => ({
    title: 'ERREUR DE SALON',
    description: message,
    level: 'error',
});

export const buildLobbyMessage = (message: string): NotificationData => ({
    title: 'SALON',
    description: message,
});

export const START_GAME_ERROR_MESSAGE = buildLobbyErrorMessage('Impossible de commencer la partie.');
export const LOBBY_NOT_FOUND_MESSAGE = buildLobbyErrorMessage('Impossible de retrouver le salon.');
export const PLAYER_KICKED_MESSAGE = buildLobbyMessage("Vous avez été expulsé du jeu par l'hôte");
