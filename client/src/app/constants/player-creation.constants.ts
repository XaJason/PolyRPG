import { ErrorType } from '@common/enum/error-type.enum';
import { GameStyle } from '@common/enum/game-style.enum';
import { PlayerStats } from '@common/interface/player.interface';

export const MIN_AVATAR_ID = 1;
export const MAX_AVATAR_ID = 12;
export const RANDOM_PLAYER_NAME_MAX_SUFFIX_NUMBER = 999;

export const PLAYER_CREATION_DEFAULT_STATS: PlayerStats = {
    health: 6,
    speed: 6,
    attack: 4,
    defense: 4,
    style: GameStyle.Offensive,
    numberOfTurns: 0,
    numberOfBattles: 0,
    numberOfBattlesWon: 0,
    numberOfBattlesLost: 0,
    totalHealthLost: 0,
    totalDamageDealt: 0,
    visitedTilesPercentage: 0,
};

export const RANDOM_NAME_PREFIXES: string[] = ['MediumRare', 'Talented', 'Glorious', 'Cooked', 'Cracked', 'FeetLoving', 'Legendary', 'Lowkirken'];
export const RANDOM_NAME_SUFFIXES: string[] = ['VibeCoder', 'Doomscroller', 'HEC_student', 'Gamer'];

export const PLAYER_CREATION_ERROR_MESSAGES: Record<ErrorType, string> = {
    [ErrorType.NotFound]: "La partie spécifiée n'existe pas ou a été supprimée.",
    [ErrorType.Conflict]: 'Impossible de rejoindre : partie verouillée. Réessayer ou revenir à la vue initiale.',
    [ErrorType.Validation]: 'Les informations fournies sont invalides (nom, avatar ou statistiques).',
    [ErrorType.Internal]: 'Une erreur interne du serveur est survenue. Veuillez réessayer plus tard.',
    [ErrorType.Forbidden]: "L'accès à cette partie est interdit.",
};

export const PLAYER_CREATION_FALLBACK_ERROR_MESSAGE = 'Une erreur inattendue est survenue.';

export const PLAYER_NOT_FOUND_MESSAGE = 'Impossible de retrouver le joueur.';

export const GAME_STARTED_KICK_MESSAGE = 'La partie que vous tentez de rejoindre a été démarrée.';
