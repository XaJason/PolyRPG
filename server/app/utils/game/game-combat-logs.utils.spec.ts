/**
 * TESTING STRATEGY (SPRINT 3 — classic game mode, combat)
 * Covers `buildDetailedCombatLogs`: each line documents base stats, posture bonus, die,
 * malus, totals, pairwise differences, and per-attack outcomes. Pure strings — no I/O.
 *
 * EDGE CASE:
 * - Zero damage: result lines must say « no damage » so players see a clear no-hit outcome.
 *
 * Test descriptions were drafted with AI assistance.
 */

import { buildDetailedCombatLogs } from '@app/utils/game/game-combat-logs.utils';
import { GameTestHelper } from '@app/game.test-helper';
import { PlayerCombatInfo } from '@common/interface/player-combat-stats.interface';
import { Player } from '@common/interface/player.interface';

const DETAILED_COMBAT_LOG_LINE_COUNT = 8;

describe('buildDetailedCombatLogs', () => {
    const clone = (p: Player): Player => JSON.parse(JSON.stringify(p)) as Player;

    it('should include attack and defense breakdowns and difference lines for both fighters', () => {
        const attacker = clone(GameTestHelper.mockHostPlayer);
        const defender = clone(GameTestHelper.mockPlayer);
        attacker.name = 'Attacker';
        defender.name = 'Defender';

        const attackerInfo: PlayerCombatInfo = {
            player: attacker,
            round: 1,
            attackDieValue: 3,
            defenseDieValue: 2,
            attackPostureBonus: 2,
            defensePostureBonus: 0,
            iceMalus: 0,
            damageDealt: 4,
        };
        const defenderInfo: PlayerCombatInfo = {
            player: defender,
            round: 1,
            attackDieValue: 2,
            defenseDieValue: 4,
            attackPostureBonus: 0,
            defensePostureBonus: 2,
            iceMalus: 0,
            damageDealt: 1,
        };

        const logs = buildDetailedCombatLogs(attacker, defender, attackerInfo, defenderInfo);

        expect(logs.length).toBe(DETAILED_COMBAT_LOG_LINE_COUNT);
        expect(logs[0]).toContain('Detailed attack calculation (Attacker)');
        expect(logs[0]).toContain('posture bonus 2');
        expect(logs[1]).toContain('Detailed defense calculation (Defender)');
        expect(logs[4]).toContain('Difference');
        expect(logs[6]).toContain('Attack result from');
    });

    it('should use the "no damage" wording in result lines when damage is zero', () => {
        const attacker = clone(GameTestHelper.mockHostPlayer);
        const defender = clone(GameTestHelper.mockPlayer);

        const z: PlayerCombatInfo = {
            player: attacker,
            round: 1,
            attackDieValue: 1,
            defenseDieValue: 1,
            attackPostureBonus: 0,
            defensePostureBonus: 0,
            iceMalus: 0,
            damageDealt: 0,
        };
        const w: PlayerCombatInfo = {
            player: defender,
            round: 1,
            attackDieValue: 1,
            defenseDieValue: 1,
            attackPostureBonus: 0,
            defensePostureBonus: 0,
            iceMalus: 0,
            damageDealt: 0,
        };

        const logs = buildDetailedCombatLogs(attacker, defender, z, w);
        const resultLines = logs.filter((line) => line.startsWith('Attack result from'));

        expect(resultLines.every((line) => line.includes('no damage'))).toBe(true);
    });
});
