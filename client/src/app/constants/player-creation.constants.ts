import { NotificationData } from '@app/interfaces/notification.interface';
import { ErrorType } from '@common/enum/error-type.enum';
import { GameStyle } from '@common/enum/game-style.enum';
import { PlayerSpecs } from '@common/interface/player.interface';

export const MIN_AVATAR_ID = 1;
export const MAX_AVATAR_ID = 12;
export const RANDOM_PLAYER_NAME_MAX_SUFFIX_NUMBER = 999;

export const PLAYER_CREATION_DEFAULT_SPECS: PlayerSpecs = {
    health: 6,
    speed: 6,
    attack: 4,
    defense: 4,
    style: GameStyle.Offensive,
};

export const RANDOM_NAME_PREFIXES: string[] = ['MediumRare', 'Talented', 'Glorious', 'Cooked', 'Cracked', 'FeetLoving', 'Legendary', 'Lowkirken'];
export const RANDOM_NAME_SUFFIXES: string[] = ['VibeCoder', 'Doomscroller', 'HEC_student', 'Gamer'];

export const buildPlayerCreationErrorMessage = (message: string): NotificationData => ({
    title: 'ERREUR DE CRÉATION DE JOUEUR',
    description: message,
    level: 'error',
});

export const PLAYER_CREATION_ERROR_MESSAGES: Record<ErrorType, NotificationData> = {
    [ErrorType.NotFound]: buildPlayerCreationErrorMessage("La partie spécifiée n'existe pas ou a été supprimée."),
    [ErrorType.Conflict]: buildPlayerCreationErrorMessage('Impossible de rejoindre : partie verouillée. Réessayer ou revenir à la vue initiale.'),
    [ErrorType.Validation]: buildPlayerCreationErrorMessage('Les informations fournies sont invalides (nom, avatar ou statistiques).'),
    [ErrorType.Internal]: buildPlayerCreationErrorMessage('Une erreur interne du serveur est survenue. Veuillez réessayer plus tard.'),
    [ErrorType.Forbidden]: buildPlayerCreationErrorMessage("L'accès à cette partie est interdit."),
};

export const PLAYER_CREATION_FALLBACK_ERROR_MESSAGE = buildPlayerCreationErrorMessage('Une erreur inattendue est survenue.');
export const PLAYER_NOT_FOUND_MESSAGE = buildPlayerCreationErrorMessage('Impossible de retrouver le joueur.');
export const GAME_STARTED_KICK_MESSAGE = buildPlayerCreationErrorMessage('La partie que vous tentez de rejoindre a été démarrée.');
