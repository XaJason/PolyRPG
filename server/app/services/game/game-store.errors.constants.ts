export const GAME_NOT_FOUND_MESSAGE = "Le jeu spécifié n'existe pas";
export const PLAYER_NOT_FOUND_IN_GAME_MESSAGE = "Le joueur spécifié n'existe pas dans ce jeu";
export const GAME_MAP_PREVIEW_NOT_FOUND_MESSAGE = "La carte de jeu spécifiée n'existe pas ou n'a pas d'image de prévisualisation";
export const GAME_IS_FULL_MESSAGE = 'Le jeu est complet et ne peut pas accueillir de nouveaux joueurs';
export const GAME_IS_STARTED_MESSAGE = 'Le jeu a déjà commencé et ne peut pas accueillir de nouveaux joueurs';
export const GAME_REQUIRES_MINIMUM_PLAYERS_MESSAGE = 'La partie doit contenir au moins 2 joueurs pour commencer';
export const GAME_CLOSED_MESSAGE = "La partie en cours a été supprimée parce que l'hôte a quitté";
export const LAST_PLAYER_STANDING_MESSAGE = 'La partie est terminée sans gagnant car tous les autres joueurs ont quitté';
export const buildPlayerKickedLobbyMessage = (playerName: string): string => `${playerName} a été expulsé du salon par l'hôte`;
