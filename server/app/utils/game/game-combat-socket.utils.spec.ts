/**
 * TESTING STRATEGY (SPRINT 3 - classic game mode, combat)
 * Covers `resolveCombatSocketIds`, a pure helper that reads socket ids from the player service
 * and removes missing sockets before combat notifications are emitted.
 * Out of scope: the downstream emission logic that consumes the returned socket ids.
 */

import { PlayerService } from '@app/services/player/player.service';
import { resolveCombatSocketIds } from '@app/utils/game/game-combat-socket.utils';

describe('resolveCombatSocketIds', () => {
    it('should return both socket ids when the player service finds them', () => {
        const playerService = {
            getSocketIdFromPlayerId: jest.fn().mockImplementation((gameId: string, playerId: string) => `${gameId}-${playerId}-socket`),
        } as unknown as Pick<PlayerService, 'getSocketIdFromPlayerId'>;

        const socketIds = resolveCombatSocketIds(playerService as PlayerService, 'game-1', 'attacker-1', 'target-1');

        expect(socketIds).toEqual(['game-1-attacker-1-socket', 'game-1-target-1-socket']);
    });

    it('should filter out missing socket ids and keep only valid matches', () => {
        const playerService = {
            getSocketIdFromPlayerId: jest.fn().mockImplementation((gameId: string, playerId: string) => {
                if (playerId === 'target-1') return `${gameId}-${playerId}-socket`;
                return undefined;
            }),
        } as unknown as Pick<PlayerService, 'getSocketIdFromPlayerId'>;

        const socketIds = resolveCombatSocketIds(playerService as PlayerService, 'game-1', 'attacker-1', 'target-1');

        expect(socketIds).toEqual(['game-1-target-1-socket']);
    });

    it('should return an empty array when both players have no socket id', () => {
        const playerService = {
            getSocketIdFromPlayerId: jest.fn().mockReturnValue(undefined),
        } as unknown as Pick<PlayerService, 'getSocketIdFromPlayerId'>;

        const socketIds = resolveCombatSocketIds(playerService as PlayerService, 'game-1', 'attacker-1', 'target-1');

        expect(socketIds).toEqual([]);
    });

    it('should keep duplicate socket ids when attacker and target resolve to the same socket', () => {
        const sharedSocketId = 'shared-socket';
        const playerService = {
            getSocketIdFromPlayerId: jest.fn().mockReturnValue(sharedSocketId),
        } as unknown as Pick<PlayerService, 'getSocketIdFromPlayerId'>;

        const socketIds = resolveCombatSocketIds(playerService as PlayerService, 'game-1', 'same-player', 'same-player');

        expect(socketIds).toEqual([sharedSocketId, sharedSocketId]);
    });

    it('should query the player service with attacker id first and target id second', () => {
        const playerService = {
            getSocketIdFromPlayerId: jest.fn().mockReturnValue(undefined),
        } as unknown as Pick<PlayerService, 'getSocketIdFromPlayerId'>;

        resolveCombatSocketIds(playerService as PlayerService, 'game-1', 'attacker-1', 'target-1');

        expect(playerService.getSocketIdFromPlayerId).toHaveBeenNthCalledWith(1, 'game-1', 'attacker-1');
        expect(playerService.getSocketIdFromPlayerId).toHaveBeenNthCalledWith(2, 'game-1', 'target-1');
    });
});
