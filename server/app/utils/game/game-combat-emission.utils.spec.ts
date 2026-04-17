/**
 * TESTING STRATEGY (SPRINT 3 - classic game mode, combat)
 * Covers combat emission helpers that format and route combat logs. The tests isolate the socket emit
 * calls and verify payload composition; downstream socket transport is out of scope.
 */

import { GameTestHelper } from '@app/game.test-helper';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { emitCombatResultLogs, emitCombatStartLog, emitGameOverLog, emitPrivateCombatRoundLogs } from '@app/utils/game/game-combat-emission.utils';
import { GameType } from '@common/enum/game-type.enum';
import { GameStyle } from '@common/enum/game-style.enum';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { PlayerCombatInfo } from '@common/interface/player-combat-stats.interface';

describe('combat emission helpers', () => {
    const ATTACKER_FIRST_ROLL = 3;
    const DEFENDER_FIRST_ROLL = 2;
    const TARGET_ATTACKER_ROLL = 2;
    const TARGET_DEFENDER_ROLL = 4;
    const EXPECTED_EMIT_CALLS_PER_ROUND = 8;

    const clonePlayer = (player: Player, name: string, id: string): Player =>
        ({
            ...player,
            id,
            name,
            state: { ...player.state },
            specs: { ...player.specs, style: GameStyle.Offensive },
        }) as Player;

    const buildCombatInfo = (player: Player, round: number, attackDieValue: number, defenseDieValue: number): PlayerCombatInfo => ({
        player,
        round,
        attackDieValue,
        defenseDieValue,
        attackPostureBonus: 1,
        defensePostureBonus: 2,
        iceMalus: 0,
        damageDealt: 2,
    });

    it('should emit a combat start log with both players involved', () => {
        const socketEmitService = { emitLog: jest.fn() } as unknown as Pick<SocketEmitService, 'emitLog'>;
        const attacker = clonePlayer(GameTestHelper.mockHostPlayer, 'Attaquant', 'attacker');
        const defender = clonePlayer(GameTestHelper.mockPlayer, 'Défenseur', 'defender');

        emitCombatStartLog(socketEmitService as SocketEmitService, 'game-1', attacker, defender);

        expect(socketEmitService.emitLog).toHaveBeenCalledWith(
            'game-1',
            expect.objectContaining({
                log: expect.objectContaining({
                    text: 'Début du combat entre Attaquant et Défenseur.',
                    playersInvolved: ['Attaquant', 'Défenseur'],
                }),
            }),
        );
    });

    it('should emit combat result logs with or without a defender name', () => {
        const socketEmitService = { emitLog: jest.fn() } as unknown as Pick<SocketEmitService, 'emitLog'>;

        emitCombatResultLogs({
            socketEmitService: socketEmitService as SocketEmitService,
            gameId: 'game-1',
            attackerName: 'Attaquant',
            defenderName: 'Défenseur',
            resultText: 'Attaquant gagne le combat contre Défenseur.',
        });

        emitCombatResultLogs({
            socketEmitService: socketEmitService as SocketEmitService,
            gameId: 'game-2',
            attackerName: 'Attaquant',
            defenderName: '',
            resultText: 'Attaquant gagne le combat par abandon.',
        });

        expect(socketEmitService.emitLog).toHaveBeenCalledWith(
            'game-1',
            expect.objectContaining({
                log: expect.objectContaining({ text: 'Fin du combat.', playersInvolved: ['Attaquant', 'Défenseur'] }),
            }),
        );
        expect(socketEmitService.emitLog).toHaveBeenCalledWith(
            'game-2',
            expect.objectContaining({
                log: expect.objectContaining({ text: 'Fin du combat.', playersInvolved: ['Attaquant'] }),
            }),
        );
    });

    it('should emit a game over log with the active players list', () => {
        const socketEmitService = { emitLog: jest.fn() } as unknown as Pick<SocketEmitService, 'emitLog'>;
        const winner = clonePlayer(GameTestHelper.mockHostPlayer, 'Gagnant', 'winner');
        const inactivePlayer = clonePlayer(GameTestHelper.mockPlayer, 'Absent', 'inactive');
        inactivePlayer.state.hasLeftGame = true;
        const game = {
            ...GameTestHelper.mockGame,
            id: 'game-1',
            gameMap: { ...GameTestHelper.mockGame.gameMap, gameType: GameType.Classic },
            players: [winner, inactivePlayer],
        } as Game;

        emitGameOverLog(socketEmitService as SocketEmitService, game, winner);

        expect(socketEmitService.emitLog).toHaveBeenCalledWith(
            'game-1',
            expect.objectContaining({
                log: expect.objectContaining({
                    text: expect.stringContaining('Fin de partie! Vainqueur: Gagnant.'),
                    playersInvolved: ['Gagnant'],
                }),
            }),
        );
    });

    it('should emit detailed private combat logs only when both socket ids are available', () => {
        const socketEmitService = { emitLog: jest.fn() } as unknown as Pick<SocketEmitService, 'emitLog'>;
        const playerService = {
            getSocketIdFromPlayerId: jest.fn().mockImplementation((gameId: string, playerId: string) => `${gameId}-${playerId}-socket`),
        } as unknown as Pick<PlayerService, 'getSocketIdFromPlayerId'>;
        const attacker = clonePlayer(GameTestHelper.mockHostPlayer, 'Attaquant', 'attacker');
        const targetPlayer = clonePlayer(GameTestHelper.mockPlayer, 'Défenseur', 'defender');

        emitPrivateCombatRoundLogs({
            socketEmitService: socketEmitService as SocketEmitService,
            playerService: playerService as PlayerService,
            gameId: 'game-1',
            attacker,
            targetPlayer,
            combatInfo: [
                buildCombatInfo(attacker, 1, ATTACKER_FIRST_ROLL, DEFENDER_FIRST_ROLL),
                buildCombatInfo(targetPlayer, 1, TARGET_ATTACKER_ROLL, TARGET_DEFENDER_ROLL),
            ],
        });

        expect(socketEmitService.emitLog).toHaveBeenCalledTimes(EXPECTED_EMIT_CALLS_PER_ROUND);
        expect(socketEmitService.emitLog).toHaveBeenCalledWith(
            'game-1',
            expect.objectContaining({
                log: expect.objectContaining({ playersInvolved: ['Attaquant', 'Défenseur'] }),
            }),
            ['game-1-attacker-socket', 'game-1-defender-socket'],
        );
    });

    it('should skip private combat logs when no combat socket ids can be resolved', () => {
        const socketEmitService = { emitLog: jest.fn() } as unknown as Pick<SocketEmitService, 'emitLog'>;
        const playerService = {
            getSocketIdFromPlayerId: jest.fn().mockReturnValue(undefined),
        } as unknown as Pick<PlayerService, 'getSocketIdFromPlayerId'>;
        const attacker = clonePlayer(GameTestHelper.mockHostPlayer, 'Attaquant', 'attacker');
        const targetPlayer = clonePlayer(GameTestHelper.mockPlayer, 'Défenseur', 'defender');

        emitPrivateCombatRoundLogs({
            socketEmitService: socketEmitService as SocketEmitService,
            playerService: playerService as PlayerService,
            gameId: 'game-1',
            attacker,
            targetPlayer,
            combatInfo: [
                buildCombatInfo(attacker, 1, ATTACKER_FIRST_ROLL, DEFENDER_FIRST_ROLL),
                buildCombatInfo(targetPlayer, 1, TARGET_ATTACKER_ROLL, TARGET_DEFENDER_ROLL),
            ],
        });

        expect(socketEmitService.emitLog).not.toHaveBeenCalled();
    });
});
