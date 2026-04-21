import { VirtualPlayerType } from '@common/enum/virtual-player-type.enum';

interface VirtualPlayerTypeIndicator {
    iconName: string;
    ariaLabel: string;
}

interface VirtualPlayerUiState {
    indicator: VirtualPlayerTypeIndicator;
    isDefensiveVirtualPlayer: boolean;
    isAggressiveVirtualPlayer: boolean;
}

const AGGRESSIVE_VIRTUAL_PLAYER_INDICATOR: VirtualPlayerTypeIndicator = {
    iconName: 'swords',
    ariaLabel: 'Aggressive VP',
};

const DEFENSIVE_VIRTUAL_PLAYER_INDICATOR: VirtualPlayerTypeIndicator = {
    iconName: 'shield',
    ariaLabel: 'Defensive VP',
};

export function isDefensiveVirtualPlayerType(virtualPlayerType?: VirtualPlayerType): boolean {
    return virtualPlayerType === VirtualPlayerType.Defensive;
}

export function resolveVirtualPlayerTypeIndicator(virtualPlayerType?: VirtualPlayerType): VirtualPlayerTypeIndicator {
    return isDefensiveVirtualPlayerType(virtualPlayerType) ? DEFENSIVE_VIRTUAL_PLAYER_INDICATOR : AGGRESSIVE_VIRTUAL_PLAYER_INDICATOR;
}

export function resolveVirtualPlayerUiState(isVirtual: boolean, virtualPlayerType?: VirtualPlayerType): VirtualPlayerUiState {
    const isDefensiveVirtualPlayer = isVirtual && isDefensiveVirtualPlayerType(virtualPlayerType);

    return {
        indicator: resolveVirtualPlayerTypeIndicator(virtualPlayerType),
        isDefensiveVirtualPlayer,
        isAggressiveVirtualPlayer: isVirtual && !isDefensiveVirtualPlayer,
    };
}
