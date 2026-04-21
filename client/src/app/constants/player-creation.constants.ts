import { NotificationData } from '@app/interfaces/notification.interface';
import { PLAYER_BASE_SPECS } from '@common/common.constants';
import { ErrorType } from '@common/enum/error-type.enum';
import { GameStyle } from '@common/enum/game-style.enum';
import { PlayerSpecs } from '@common/interface/player.interface';

export const RANDOM_PLAYER_NAME_MAX_SUFFIX_NUMBER = 999;

export const PLAYER_CREATION_DEFAULT_SPECS: PlayerSpecs = {
    ...PLAYER_BASE_SPECS,
    style: GameStyle.Offensive,
};

export const RANDOM_NAME_PREFIXES: string[] = [
    'MediumRare',
    'Talented',
    'Glorious',
    'Cooked',
    'Cracked',
    'FeetLoving',
    'Legendary',
    'Lowkirken',
    'Sigma',
    'Skibidi',
    'Gyatt',
    'Delulu',
    'Glazing',
    'Brainrot',
    'Ohio',
    'Mewing',
    'Mogging',
    'Pookiefied',
    'NoCap',
    'Gooning',
    'Sussy',
    'GoofyAhh',
    'Based',
    'Bussin',
    'Sweaty',
    'Aura',
    'Edging',
    'Cursed',
    'Toxic',
    'Goated',
    'Malding',
    'Tryhard',
    'Gigachad',
    'Broke',
];

export const RANDOM_NAME_SUFFIXES: string[] = [
    'VibeCoder',
    'Doomscroller',
    'HEC_student',
    'Gamer',
    'Enjoyer',
    'Pilled',
    'Maxxer',
    'Looksmaxxer',
    'Rizzler',
    'Glazer',
    'Grindset',
    'Gooner',
    'Ahh',
    'Frfr',
    'Shill',
    'W_Taker',
    'NPC',
    'Yapper',
    'TaxEvader',
    'DiscordMod',
    'Kitten',
    'Goblin',
    'Gatekeeper',
    'Chad',
    'Muncher',
    'Hater',
    'Leetcoder',
    'PolyTechie',
    'QuantBro',
    'Edgelord',
    'CodeMonkey',
    'Intern',
    'DebugGod',
    'Scrub',
    'Main',
];

export const buildPlayerCreationErrorMessage = (message: string): NotificationData => ({
    title: 'PLAYER CREATION ERROR',
    description: message,
    level: 'error',
});

export const PLAYER_CREATION_ERROR_MESSAGES: Record<ErrorType, NotificationData> = {
    [ErrorType.NotFound]: buildPlayerCreationErrorMessage('The specified game does not exist or has been deleted.'),
    [ErrorType.Conflict]: buildPlayerCreationErrorMessage('Unable to join: game is locked. Retry or return to the home page.'),
    [ErrorType.Validation]: buildPlayerCreationErrorMessage('The provided information is invalid (name, avatar, or stats).'),
    [ErrorType.Internal]: buildPlayerCreationErrorMessage('An internal server error occurred. Please try again later.'),
    [ErrorType.Forbidden]: buildPlayerCreationErrorMessage('Access to this game is forbidden.'),
};

export const PLAYER_CREATION_FALLBACK_ERROR_MESSAGE = buildPlayerCreationErrorMessage('An unexpected error occurred.');
export const PLAYER_NOT_FOUND_MESSAGE = buildPlayerCreationErrorMessage('Unable to find the player.');
export const GAME_STARTED_KICK_MESSAGE = buildPlayerCreationErrorMessage('The game you are trying to join has already started.');
