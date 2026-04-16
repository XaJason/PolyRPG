import { PlayerService } from '@app/services/player/player.service';

export function resolveCombatSocketIds(playerService: PlayerService, gameId: string, attackerId: string, targetPlayerId: string): string[] {
    return [playerService.getSocketIdFromPlayerId(gameId, attackerId), playerService.getSocketIdFromPlayerId(gameId, targetPlayerId)].filter(
        (socketId): socketId is string => !!socketId,
    );
}
