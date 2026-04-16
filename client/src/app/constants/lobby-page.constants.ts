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
export const ADD_VIRTUAL_PLAYER_BUTTON_LABEL = 'Ajouter JV';
export const ADD_VIRTUAL_PLAYER_FALLBACK_ERROR_MESSAGE = "Impossible d'ajouter un joueur virtuel.";
export const REMOVE_VIRTUAL_PLAYER_FALLBACK_ERROR_MESSAGE = 'Impossible de retirer ce joueur virtuel.';
export const START_DISABLED_TOO_FEW_PLAYERS_MESSAGE = 'Il faut au moins 2 joueurs pour démarrer le jeu.';
export const START_DISABLED_CTF_ODD_PLAYERS_MESSAGE = 'Pour le mode CTF, le nombre de joueurs doit être pair.';
