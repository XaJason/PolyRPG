import { VirtualPlayerType } from '@common/enum/virtual-player-type.enum';

interface VirtualPlayerTypeIndicator {
    iconName: string;
    ariaLabel: string;
}

const AGGRESSIVE_VIRTUAL_PLAYER_INDICATOR: VirtualPlayerTypeIndicator = {
    iconName: 'swords',
    ariaLabel: 'JV agressif',
};

const DEFENSIVE_VIRTUAL_PLAYER_INDICATOR: VirtualPlayerTypeIndicator = {
    iconName: 'shield',
    ariaLabel: 'JV défensif',
};

export function isDefensiveVirtualPlayerType(virtualPlayerType?: VirtualPlayerType): boolean {
    return virtualPlayerType === VirtualPlayerType.Defensive;
}

export function resolveVirtualPlayerTypeIndicator(virtualPlayerType?: VirtualPlayerType): VirtualPlayerTypeIndicator {
    return isDefensiveVirtualPlayerType(virtualPlayerType) ? DEFENSIVE_VIRTUAL_PLAYER_INDICATOR : AGGRESSIVE_VIRTUAL_PLAYER_INDICATOR;
}
