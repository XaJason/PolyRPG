import { VirtualPlayerType } from '@common/enum/virtual-player-type.enum';
import { Player } from '@common/interface/player.interface';

export function resolveVirtualPlayerType(player: Player): VirtualPlayerType {
    if (!player.isVirtual) {
        throw new Error(`Player ${player.id} is not virtual.`);
    }

    if (player.virtualPlayerType == null) {
        throw new Error(`Missing virtual player type for player ${player.id}.`);
    }

    return player.virtualPlayerType;
}

export function isAggressiveVirtualPlayer(player: Player): boolean {
    return resolveVirtualPlayerType(player) === VirtualPlayerType.Aggressive;
}

export function isDefensiveVirtualPlayer(player: Player): boolean {
    return resolveVirtualPlayerType(player) === VirtualPlayerType.Defensive;
}
