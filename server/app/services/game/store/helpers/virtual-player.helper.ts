import {
    VIRTUAL_PLAYER_AVATAR_MAX_INDEX,
    VIRTUAL_PLAYER_AVATAR_MIN_INDEX,
    VIRTUAL_PLAYER_BASE_SPECS,
    VIRTUAL_PLAYER_BONUS_ATTRIBUTES,
    VIRTUAL_PLAYER_BONUS_VALUE,
    VIRTUAL_PLAYER_NAMES,
} from '@app/constants/virtual-player.constants';
import { NewPlayerInfoDto } from '@app/model/dto/player/new-player-info.dto';
import { GameStyle } from '@common/enum/game-style.enum';
import { Player } from '@common/interface/player.interface';

export function buildVirtualPlayerInfo(existingPlayers: Player[], selectedAvatars: Set<number>, style: GameStyle): NewPlayerInfoDto | null {
    const avatarIndex = pickRandomAvailableAvatar(selectedAvatars);
    if (typeof avatarIndex === 'undefined') {
        return null;
    }

    return {
        avatarIndex,
        name: pickRandomVirtualPlayerName(existingPlayers),
        specs: createVirtualPlayerSpecs(style),
        isVirtual: true,
    } as NewPlayerInfoDto;
}

function pickRandomVirtualPlayerName(existingPlayers: Player[]): string {
    const takenNames = new Set(existingPlayers.map((player) => player.name));
    const availableNames = VIRTUAL_PLAYER_NAMES.filter((name) => !takenNames.has(name));
    const namesPool = availableNames.length > 0 ? availableNames : VIRTUAL_PLAYER_NAMES;
    return pickRandomValue(namesPool);
}

function createVirtualPlayerSpecs(style: GameStyle): Player['specs'] {
    const specs: Player['specs'] = {
        ...VIRTUAL_PLAYER_BASE_SPECS,
        style,
    };
    const bonusAttribute = pickRandomValue(VIRTUAL_PLAYER_BONUS_ATTRIBUTES);
    specs[bonusAttribute] += VIRTUAL_PLAYER_BONUS_VALUE;
    return specs;
}

function pickRandomAvailableAvatar(selectedAvatars: Set<number>): number | undefined {
    const availableAvatars: number[] = [];

    for (let avatarIndex = VIRTUAL_PLAYER_AVATAR_MIN_INDEX; avatarIndex <= VIRTUAL_PLAYER_AVATAR_MAX_INDEX; avatarIndex++) {
        if (!selectedAvatars.has(avatarIndex)) {
            availableAvatars.push(avatarIndex);
        }
    }

    if (availableAvatars.length === 0) {
        return;
    }

    return pickRandomValue(availableAvatars);
}

function pickRandomValue<T>(values: T[]): T {
    const randomIndex = Math.floor(Math.random() * values.length);
    return values[randomIndex];
}
