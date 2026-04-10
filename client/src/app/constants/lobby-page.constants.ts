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
export const START_GAME_BUTTON_LABEL = 'Démarrer';
export const ADD_OFFENSIVE_VIRTUAL_PLAYER_BUTTON_LABEL = 'Ajouter JV agressif';
export const ADD_DEFENSIVE_VIRTUAL_PLAYER_BUTTON_LABEL = 'Ajouter JV défensif';
export const ADD_VIRTUAL_PLAYER_FALLBACK_ERROR_MESSAGE = "Impossible d'ajouter un joueur virtuel.";
export const REMOVE_VIRTUAL_PLAYER_FALLBACK_ERROR_MESSAGE = 'Impossible de retirer ce joueur virtuel.';
