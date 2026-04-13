import { GameStyle } from '@common/enum/game-style.enum';
import { VirtualPlayerType } from '@common/enum/virtual-player-type.enum';
import { Player } from '@common/interface/player.interface';

export function resolveVirtualPlayerType(player: Player): VirtualPlayerType {
    if (player.virtualPlayerType === VirtualPlayerType.Defensive) {
        return VirtualPlayerType.Defensive;
    }

    if (player.virtualPlayerType === VirtualPlayerType.Aggressive) {
        return VirtualPlayerType.Aggressive;
    }

    return player.specs.style === GameStyle.Defensive ? VirtualPlayerType.Defensive : VirtualPlayerType.Aggressive;
}

export function isAggressiveVirtualPlayer(player: Player): boolean {
    return resolveVirtualPlayerType(player) === VirtualPlayerType.Aggressive;
}

export function isDefensiveVirtualPlayer(player: Player): boolean {
    return resolveVirtualPlayerType(player) === VirtualPlayerType.Defensive;
}
