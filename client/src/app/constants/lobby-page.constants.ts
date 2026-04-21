import { NotificationData } from '@app/interfaces/notification.interface';

export const buildLobbyErrorMessage = (message: string): NotificationData => ({
    title: 'LOBBY ERROR',
    description: message,
    level: 'error',
});

export const buildLobbyMessage = (message: string): NotificationData => ({
    title: 'LOBBY',
    description: message,
});

export const START_GAME_ERROR_MESSAGE = buildLobbyErrorMessage('Unable to start the game.');
export const LOBBY_NOT_FOUND_MESSAGE = buildLobbyErrorMessage('Unable to find the lobby.');
export const PLAYER_KICKED_MESSAGE = buildLobbyMessage('You have been kicked from the game by the host');
export const START_GAME_BUTTON_LABEL = 'Start';
export const ADD_VIRTUAL_PLAYER_BUTTON_LABEL = 'Add VP';
export const ADD_VIRTUAL_PLAYER_FALLBACK_ERROR_MESSAGE = 'Unable to add a virtual player.';
export const REMOVE_VIRTUAL_PLAYER_FALLBACK_ERROR_MESSAGE = 'Unable to remove this virtual player.';
export const START_DISABLED_TOO_FEW_PLAYERS_MESSAGE = 'At least 2 players are required to start the game.';
export const START_DISABLED_CTF_ODD_PLAYERS_MESSAGE = 'For CTF mode, the number of players must be even.';
