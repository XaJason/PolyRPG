import { PlayerSpecs } from '@common/interface/player.interface';

export const VIRTUAL_PLAYER_NAMES: string[] = [
    'NovaFox',
    'CrimsonByte',
    'SilentForge',
    'IronPulse',
    'TurboWarden',
    'ShadowGlitch',
    'ArcTitan',
    'SteelQuill',
    'NeonGuard',
    'BorealStrike',
];

export const VIRTUAL_PLAYER_AVATAR_MIN_INDEX = 1;
export const VIRTUAL_PLAYER_AVATAR_MAX_INDEX = 12;
export const VIRTUAL_PLAYER_BONUS_VALUE = 2;
export const VIRTUAL_PLAYER_BONUS_ATTRIBUTES: (keyof Pick<PlayerSpecs, 'health' | 'speed'>)[] = ['health', 'speed'];

export const VIRTUAL_PLAYER_BASE_SPECS: Omit<PlayerSpecs, 'style'> = {
    health: 6,
    speed: 6,
    attack: 4,
    defense: 4,
};

export const VIRTUAL_PLAYER_NO_AVAILABLE_AVATAR_MESSAGE = "Impossible d'ajouter un joueur virtuel : aucun avatar n'est disponible.";

export const VIRTUAL_PLAYER_PRE_TURN_THINK_DELAY_MIN_MS = 500;
export const VIRTUAL_PLAYER_PRE_TURN_THINK_DELAY_MAX_MS = 2000;
export const VIRTUAL_PLAYER_INTER_ACTION_DELAY_MS = 500;
