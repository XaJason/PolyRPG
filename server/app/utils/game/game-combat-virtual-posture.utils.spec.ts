/**
 * TESTING STRATEGY (SPRINT 3 - classic game mode, combat)
 * Covers `applyVirtualPostures`, a pure helper that assigns default postures to virtual players
 * when the round starts. The tests isolate the posture decision logic and do not exercise combat timing.
 */

import { GameTestHelper } from '@app/game.test-helper';
import { PostureSelectionContext } from '@app/game/interfaces/posture-selection-context.interface';
import { applyVirtualPostures } from '@app/utils/game/game-combat-virtual-posture.utils';
import { CombatPosture } from '@common/enum/combat-posture.enum';
import { GameStyle } from '@common/enum/game-style.enum';
import { VirtualPlayerType } from '@common/enum/virtual-player-type.enum';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';

describe('applyVirtualPostures', () => {
    const buildVirtualPlayer = (id: string, type: VirtualPlayerType): Player =>
        ({
            ...GameTestHelper.mockHostPlayer,
            id,
            isHost: false,
            isVirtual: true,
            virtualPlayerType: type,
            specs: {
                ...GameTestHelper.mockHostPlayer.specs,
                style: GameStyle.Offensive,
            },
        }) as Player;

    const buildGame = (players: Player[]): Game => ({
        ...GameTestHelper.mockGame,
        players,
    });

    it('should assign offensive and defensive postures to virtual players with no selected posture yet', () => {
        const attacker = buildVirtualPlayer('attacker', VirtualPlayerType.Aggressive);
        const attacked = buildVirtualPlayer('defender', VirtualPlayerType.Defensive);
        const game = buildGame([attacker, attacked]);
        const context: PostureSelectionContext = {
            playersInCombat: [attacker.id, attacked.id],
            attackerPosture: null,
            attackedPosture: null,
            resolve: null,
            round: 1,
        };

        applyVirtualPostures(game, context);

        expect(context.attackerPosture).toBe(CombatPosture.Offensive);
        expect(context.attackedPosture).toBe(CombatPosture.Defensive);
    });

    it('should leave existing postures unchanged when no virtual default is needed', () => {
        const attacker = {
            ...GameTestHelper.mockHostPlayer,
            isVirtual: false,
        } as Player;
        const attacked = {
            ...GameTestHelper.mockPlayer,
            isVirtual: false,
        } as Player;
        const game = buildGame([attacker, attacked]);
        const context: PostureSelectionContext = {
            playersInCombat: [attacker.id, attacked.id],
            attackerPosture: CombatPosture.Offensive,
            attackedPosture: CombatPosture.Defensive,
            resolve: null,
            round: 1,
        };

        applyVirtualPostures(game, context);

        expect(context.attackerPosture).toBe(CombatPosture.Offensive);
        expect(context.attackedPosture).toBe(CombatPosture.Defensive);
    });
});
