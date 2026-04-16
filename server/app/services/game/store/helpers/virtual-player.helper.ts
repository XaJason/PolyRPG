import { VIRTUAL_PLAYER_NAMES } from '@app/constants/virtual-player.constants';
import { NewPlayerInfoDto } from '@app/model/dto/player/new-player-info.dto';
import { pickRandomValue } from '@app/utils/random.utils';
import {
    MAX_PLAYER_AVATAR_INDEX,
    MIN_PLAYER_AVATAR_INDEX,
    PLAYER_BASE_SPECS,
    PLAYER_SPEC_BONUS_ATTRIBUTES,
    PLAYER_SPEC_BONUS_VALUE,
} from '@common/common.constants';
import { GameStyle } from '@common/enum/game-style.enum';
import { VirtualPlayerType } from '@common/enum/virtual-player-type.enum';
import { Player } from '@common/interface/player.interface';

const VIRTUAL_PLAYER_GAME_STYLES: readonly GameStyle[] = [GameStyle.Offensive, GameStyle.Defensive];

export function buildVirtualPlayerInfo(
    existingPlayers: Player[],
    selectedAvatars: Set<number>,
    virtualPlayerType: VirtualPlayerType,
): NewPlayerInfoDto | null {
    const avatarIndex = pickRandomAvailableAvatar(selectedAvatars);
    if (typeof avatarIndex === 'undefined') {
        return null;
    }

    return {
        avatarIndex,
        name: pickRandomVirtualPlayerName(existingPlayers),
        specs: createVirtualPlayerSpecs(),
        isVirtual: true,
        virtualPlayerType,
    } as NewPlayerInfoDto;
}

function pickRandomVirtualPlayerName(existingPlayers: Player[]): string {
    const takenNames = new Set(existingPlayers.map((player) => player.name));
    const availableNames = VIRTUAL_PLAYER_NAMES.filter((name) => !takenNames.has(name));
    const namesPool = availableNames.length > 0 ? availableNames : VIRTUAL_PLAYER_NAMES;
    return pickRandomValue(namesPool);
}

function createVirtualPlayerSpecs(): Player['specs'] {
    const specs: Player['specs'] = {
        ...PLAYER_BASE_SPECS,
        style: pickRandomValue(VIRTUAL_PLAYER_GAME_STYLES),
    };
    const bonusAttribute = pickRandomValue(PLAYER_SPEC_BONUS_ATTRIBUTES);
    specs[bonusAttribute] += PLAYER_SPEC_BONUS_VALUE;
    return specs;
}

function pickRandomAvailableAvatar(selectedAvatars: Set<number>): number | undefined {
    const availableAvatars: number[] = [];

    for (let avatarIndex = MIN_PLAYER_AVATAR_INDEX; avatarIndex <= MAX_PLAYER_AVATAR_INDEX; avatarIndex++) {
        if (!selectedAvatars.has(avatarIndex)) {
            availableAvatars.push(avatarIndex);
        }
    }

    if (availableAvatars.length === 0) {
        return;
    }

    return pickRandomValue(availableAvatars);
}
