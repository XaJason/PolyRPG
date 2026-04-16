/* eslint-disable max-lines -- Theres a lot of tests to do */
/**
 * TESTING STRATEGY (SPRINT 3 - classic game mode, combat)
 * Target: `@app/utils/game/game-combat-info.utils` - `getCombatInfo`, `applyCombatRoundResults`, `rollDice`.
 * No socket or persistent `Game`: `Game` and `Player` built via `GameTestHelper` + edited `tiles` grids.
 * Determinism: `jest.spyOn(..., 'rollDice')` and/or `jest.spyOn(Math, 'random')` to fix rolls without replacing the whole RNG module.
 *
 * HAPPY PATHS:
 * - Offensive / defensive posture bonuses; simultaneous damage; aggregate stats after a round.
 * - Ice tile: malus on the affected fighter (normal combat terrain).
 * - Debug mode: forced dice for instigator / opponent per product rules.
 * - `rollDice`: faces 1 and N (uniform generator bounds).
 *
 * EDGE CASES:
 * - `null` postures: no bonus (timeout / no choice - not the "both chosen" flow).
 * - Negative damage before clamp: must become 0 (no healing from combat).
 * - Toggling `game.debugMode` between `getCombatInfo` calls: dice must not stay stuck on the previous mode.
 * - Both fighters on ice: each gets the malus (tile symmetry).
 *
 * Test descriptions were drafted with AI assistance.
 */

import { ICE_MALUS, POSTURE_BOOST } from '@app/constants/game-combat.constants';
import { GameTestHelper } from '@app/game.test-helper';
import { PostureSelectionContext } from '@app/game/interfaces/posture-selection-context.interface';
import * as GameCombatInfoUtils from '@app/utils/game/game-combat-info.utils';
import { BIG_DIE, SMALL_DIE } from '@common/common.constants';
import { CombatPosture } from '@common/enum/combat-posture.enum';
import { GameStyle } from '@common/enum/game-style.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { GameMapTestHelper } from '@common/game-map.test-helper';
import { Game } from '@common/interface/game.interface';
import { PlayerCombatInfo } from '@common/interface/player-combat-stats.interface';
import { Player, PlayerSpecs, PlayerState, PlayerStats } from '@common/interface/player.interface';

const MOCK_ROLL_THREE = 3;
const DEBUG_STUB_ROLL = 99;
const DAMAGE_ATTACKER_DEALT = 4;
const DAMAGE_TARGET_DEALT = 2;
const HP_AFTER_ATTACKER_HIT = 8;
const HP_AFTER_TARGET_HIT = 6;
const DIE_SIDES_SIX = 6;
const RANDOM_MAX_APPROACHING_ONE = 0.999_999;

const baseGame = (): Game => {
    const tiles = GameMapTestHelper.mockTiles.map((row) => row.map((t) => ({ ...t })));
    return {
        ...GameTestHelper.mockGame,
        gameMap: { ...GameMapTestHelper.mockGameMap, tiles },
        debugMode: false,
    };
};

const clonePlayer = (
    p: Player,
    overrides: Partial<Omit<Player, 'state' | 'specs' | 'stats'>> & {
        state?: Partial<PlayerState>;
        specs?: Partial<PlayerSpecs>;
        stats?: Partial<PlayerStats>;
    } = {},
): Player => ({
    ...p,
    ...overrides,
    state: { ...p.state, ...overrides.state },
    specs: { ...p.specs, ...overrides.specs },
    stats: { ...p.stats, ...overrides.stats },
});

describe('getCombatInfo', () => {
    let rollDiceSpy: jest.SpyInstance;

    beforeEach(() => {
        rollDiceSpy = jest.spyOn(GameCombatInfoUtils, 'rollDice');
    });

    afterEach(() => {
        rollDiceSpy.mockRestore();
    });

    it('should apply offensive (+2 attack) and defensive (+2 defense) posture bonuses', () => {
        const game = baseGame();
        const attacker = clonePlayer(GameTestHelper.mockHostPlayer, {
            state: { position: { x: 0, y: 0 }, remainingHealth: 10 },
        });
        const attacked = clonePlayer(GameTestHelper.mockPlayer, {
            state: { position: { x: 0, y: 1 }, remainingHealth: 10 },
        });
        rollDiceSpy.mockReturnValue(MOCK_ROLL_THREE);

        const [a, d] = GameCombatInfoUtils.getCombatInfo(
            attacker,
            attacked,
            {
                playersInCombat: [attacker.id, attacked.id],
                attackerPosture: CombatPosture.Offensive,
                attackedPosture: CombatPosture.Defensive,
                resolve: null,
                round: 1,
            } satisfies PostureSelectionContext,
            game,
        );

        expect(a.attackPostureBonus).toBe(POSTURE_BOOST);
        expect(a.defensePostureBonus).toBe(0);
        expect(d.attackPostureBonus).toBe(0);
        expect(d.defensePostureBonus).toBe(POSTURE_BOOST);
    });

    it('should apply no posture bonus when postures are null after timeout or no choice', () => {
        const game = baseGame();
        const attacker = clonePlayer(GameTestHelper.mockHostPlayer, {
            state: { position: { x: 0, y: 0 }, remainingHealth: 10 },
        });
        const attacked = clonePlayer(GameTestHelper.mockPlayer, {
            state: { position: { x: 0, y: 1 }, remainingHealth: 10 },
        });
        rollDiceSpy.mockReturnValue(2);

        const [a, d] = GameCombatInfoUtils.getCombatInfo(
            attacker,
            attacked,
            {
                playersInCombat: [attacker.id, attacked.id],
                attackerPosture: null,
                attackedPosture: null,
                resolve: null,
                round: 1,
            } satisfies PostureSelectionContext,
            game,
        );

        expect(a.attackPostureBonus).toBe(0);
        expect(a.defensePostureBonus).toBe(0);
        expect(d.attackPostureBonus).toBe(0);
        expect(d.defensePostureBonus).toBe(0);
    });

    it('should apply ice malus to attack and defense totals for a player on an ice tile', () => {
        const game = baseGame();
        game.gameMap.tiles[0][0] = { terrainType: MapTerrainType.Ice, object: undefined };
        game.gameMap.tiles[0][1] = { terrainType: MapTerrainType.Ground, object: undefined };

        const attacker = clonePlayer(GameTestHelper.mockHostPlayer, {
            state: { position: { x: 0, y: 0 }, remainingHealth: 10 },
        });
        const attacked = clonePlayer(GameTestHelper.mockPlayer, {
            state: { position: { x: 0, y: 1 }, remainingHealth: 10 },
        });
        rollDiceSpy.mockReturnValue(1);

        const [a, d] = GameCombatInfoUtils.getCombatInfo(
            attacker,
            attacked,
            {
                playersInCombat: [attacker.id, attacked.id],
                attackerPosture: CombatPosture.Offensive,
                attackedPosture: CombatPosture.Offensive,
                resolve: null,
                round: 1,
            } satisfies PostureSelectionContext,
            game,
        );

        expect(a.iceMalus).toBe(ICE_MALUS);
        expect(d.iceMalus).toBe(0);
    });

    it('should clamp negative damage differences to 0 for both simultaneous attacks', () => {
        const game = baseGame();
        const highDefenseSpecs = { ...GameTestHelper.mockPlayerSpecs, attack: 1, defense: 10 };
        const attacker = clonePlayer(GameTestHelper.mockHostPlayer, {
            specs: highDefenseSpecs,
            state: { position: { x: 0, y: 0 }, remainingHealth: 20 },
        });
        const attacked = clonePlayer(GameTestHelper.mockPlayer, {
            specs: highDefenseSpecs,
            state: { position: { x: 0, y: 1 }, remainingHealth: 20 },
        });
        rollDiceSpy.mockReturnValue(1);

        const [a, d] = GameCombatInfoUtils.getCombatInfo(
            attacker,
            attacked,
            {
                playersInCombat: [attacker.id, attacked.id],
                attackerPosture: CombatPosture.Offensive,
                attackedPosture: CombatPosture.Offensive,
                resolve: null,
                round: 1,
            } satisfies PostureSelectionContext,
            game,
        );

        expect(a.damageDealt).toBe(0);
        expect(d.damageDealt).toBe(0);
    });

    it('should resolve both fighters damage in the same round (simultaneous exchange)', () => {
        const game = baseGame();
        const attacker = clonePlayer(GameTestHelper.mockHostPlayer, {
            specs: { ...GameTestHelper.mockPlayerSpecs, attack: 10, defense: 2 },
            state: { position: { x: 0, y: 0 }, remainingHealth: 20 },
        });
        const attacked = clonePlayer(GameTestHelper.mockPlayer, {
            specs: { ...GameTestHelper.mockPlayerSpecs, attack: 10, defense: 2 },
            state: { position: { x: 0, y: 1 }, remainingHealth: 20 },
        });
        rollDiceSpy.mockReturnValue(1);

        const [a, d] = GameCombatInfoUtils.getCombatInfo(
            attacker,
            attacked,
            {
                playersInCombat: [attacker.id, attacked.id],
                attackerPosture: CombatPosture.Offensive,
                attackedPosture: CombatPosture.Offensive,
                resolve: null,
                round: 1,
            } satisfies PostureSelectionContext,
            game,
        );

        expect(a.damageDealt).toBeGreaterThan(0);
        expect(d.damageDealt).toBeGreaterThan(0);
    });

    it('should override dice in debug mode (instigator max/min, opponent 1)', () => {
        const game = baseGame();
        game.debugMode = true;
        const attacker = clonePlayer(GameTestHelper.mockHostPlayer, {
            specs: { ...GameTestHelper.mockPlayerSpecs, style: GameStyle.Offensive },
            state: { position: { x: 0, y: 0 }, remainingHealth: 10 },
        });
        const attacked = clonePlayer(GameTestHelper.mockPlayer, {
            state: { position: { x: 0, y: 1 }, remainingHealth: 10 },
        });
        rollDiceSpy.mockReturnValue(DEBUG_STUB_ROLL);

        const [aOn, dOn] = GameCombatInfoUtils.getCombatInfo(
            attacker,
            attacked,
            {
                playersInCombat: [attacker.id, attacked.id],
                attackerPosture: CombatPosture.Offensive,
                attackedPosture: CombatPosture.Offensive,
                resolve: null,
                round: 1,
            } satisfies PostureSelectionContext,
            game,
        );

        expect(aOn.attackDieValue).toBe(BIG_DIE);
        expect(aOn.defenseDieValue).toBe(SMALL_DIE);
        expect(dOn.attackDieValue).toBe(1);
        expect(dOn.defenseDieValue).toBe(1);
    });

    it('should force defensive-style attacker dice in debug mode', () => {
        const game = baseGame();
        game.debugMode = true;
        const attacker = clonePlayer(GameTestHelper.mockHostPlayer, {
            specs: { ...GameTestHelper.mockPlayerSpecs, style: GameStyle.Defensive },
            state: { position: { x: 0, y: 0 }, remainingHealth: 10 },
        });
        const attacked = clonePlayer(GameTestHelper.mockPlayer, {
            state: { position: { x: 0, y: 1 }, remainingHealth: 10 },
        });
        rollDiceSpy.mockReturnValue(DEBUG_STUB_ROLL);

        const [aOn, dOn] = GameCombatInfoUtils.getCombatInfo(
            attacker,
            attacked,
            {
                playersInCombat: [attacker.id, attacked.id],
                attackerPosture: CombatPosture.Defensive,
                attackedPosture: CombatPosture.Offensive,
                resolve: null,
                round: 1,
            } satisfies PostureSelectionContext,
            game,
        );

        expect(aOn.attackDieValue).toBe(SMALL_DIE);
        expect(aOn.defenseDieValue).toBe(BIG_DIE);
        expect(dOn.attackDieValue).toBe(1);
        expect(dOn.defenseDieValue).toBe(1);
    });

    it('should use rolled attack dice when debug mode is off instead of forcing BIG_DIE', () => {
        const game = baseGame();
        game.debugMode = false;
        const attacker = clonePlayer(GameTestHelper.mockHostPlayer, {
            specs: { ...GameTestHelper.mockPlayerSpecs, style: GameStyle.Offensive },
            state: { position: { x: 0, y: 0 }, remainingHealth: 10 },
        });
        const attacked = clonePlayer(GameTestHelper.mockPlayer, {
            state: { position: { x: 0, y: 1 }, remainingHealth: 10 },
        });
        rollDiceSpy.mockRestore();
        const randomSpy = jest.spyOn(Math, 'random').mockReturnValue(0);

        const [aOff] = GameCombatInfoUtils.getCombatInfo(
            attacker,
            attacked,
            {
                playersInCombat: [attacker.id, attacked.id],
                attackerPosture: CombatPosture.Offensive,
                attackedPosture: CombatPosture.Offensive,
                resolve: null,
                round: 1,
            } satisfies PostureSelectionContext,
            game,
        );

        expect(aOff.attackDieValue).toBe(1);
        expect(aOff.attackDieValue).not.toBe(BIG_DIE);

        randomSpy.mockRestore();
        rollDiceSpy = jest.spyOn(GameCombatInfoUtils, 'rollDice');
    });

    it('should apply debug overrides only while debugMode is true on the same game object (dynamic toggle)', () => {
        const game = baseGame();
        const attacker = clonePlayer(GameTestHelper.mockHostPlayer, {
            specs: { ...GameTestHelper.mockPlayerSpecs, style: GameStyle.Offensive },
            state: { position: { x: 0, y: 0 }, remainingHealth: 10 },
        });
        const attacked = clonePlayer(GameTestHelper.mockPlayer, {
            state: { position: { x: 0, y: 1 }, remainingHealth: 10 },
        });
        rollDiceSpy.mockReturnValue(DEBUG_STUB_ROLL);

        game.debugMode = true;
        const [aOn] = GameCombatInfoUtils.getCombatInfo(
            attacker,
            attacked,
            {
                playersInCombat: [attacker.id, attacked.id],
                attackerPosture: CombatPosture.Offensive,
                attackedPosture: CombatPosture.Offensive,
                resolve: null,
                round: 1,
            } satisfies PostureSelectionContext,
            game,
        );
        expect(aOn.attackDieValue).toBe(BIG_DIE);

        game.debugMode = false;
        rollDiceSpy.mockRestore();
        rollDiceSpy = jest.spyOn(GameCombatInfoUtils, 'rollDice');
        const randomSpy = jest.spyOn(Math, 'random').mockReturnValue(0);
        const [aOff] = GameCombatInfoUtils.getCombatInfo(
            attacker,
            attacked,
            {
                playersInCombat: [attacker.id, attacked.id],
                attackerPosture: CombatPosture.Offensive,
                attackedPosture: CombatPosture.Offensive,
                resolve: null,
                round: 2,
            } satisfies PostureSelectionContext,
            game,
        );
        randomSpy.mockRestore();
        expect(aOff.attackDieValue).toBe(1);
        expect(aOff.attackDieValue).not.toBe(BIG_DIE);
    });

    it('should apply ice malus to both fighters when both stand on ice tiles', () => {
        const game = baseGame();
        game.gameMap.tiles[0][0] = { terrainType: MapTerrainType.Ice, object: undefined };
        game.gameMap.tiles[0][1] = { terrainType: MapTerrainType.Ice, object: undefined };

        const attacker = clonePlayer(GameTestHelper.mockHostPlayer, {
            state: { position: { x: 0, y: 0 }, remainingHealth: 10 },
        });
        const attacked = clonePlayer(GameTestHelper.mockPlayer, {
            state: { position: { x: 0, y: 1 }, remainingHealth: 10 },
        });
        rollDiceSpy.mockReturnValue(1);

        const [a, d] = GameCombatInfoUtils.getCombatInfo(
            attacker,
            attacked,
            {
                playersInCombat: [attacker.id, attacked.id],
                attackerPosture: null,
                attackedPosture: null,
                resolve: null,
                round: 1,
            } satisfies PostureSelectionContext,
            game,
        );

        expect(a.iceMalus).toBe(ICE_MALUS);
        expect(d.iceMalus).toBe(ICE_MALUS);
    });
});

describe('applyCombatRoundResults', () => {
    it('should subtract reciprocal damage and update aggregate stats', () => {
        const attacker = clonePlayer(GameTestHelper.mockHostPlayer, {
            state: { position: { x: 0, y: 0 }, remainingHealth: 10 },
        });
        const target = clonePlayer(GameTestHelper.mockPlayer, {
            state: { position: { x: 0, y: 1 }, remainingHealth: 10 },
        });

        const combatInfo: [PlayerCombatInfo, PlayerCombatInfo] = [
            {
                player: attacker,
                round: 1,
                attackDieValue: 1,
                defenseDieValue: 1,
                attackPostureBonus: 0,
                defensePostureBonus: 0,
                iceMalus: 0,
                damageDealt: DAMAGE_ATTACKER_DEALT,
            },
            {
                player: target,
                round: 1,
                attackDieValue: 1,
                defenseDieValue: 1,
                attackPostureBonus: 0,
                defensePostureBonus: 0,
                iceMalus: 0,
                damageDealt: DAMAGE_TARGET_DEALT,
            },
        ];

        GameCombatInfoUtils.applyCombatRoundResults(attacker, target, combatInfo);

        expect(attacker.state.remainingHealth).toBe(HP_AFTER_ATTACKER_HIT);
        expect(target.state.remainingHealth).toBe(HP_AFTER_TARGET_HIT);
        expect(attacker.stats.totalDamageDealt).toBe(DAMAGE_ATTACKER_DEALT);
        expect(target.stats.totalDamageDealt).toBe(DAMAGE_TARGET_DEALT);
        expect(attacker.stats.totalHealthLost).toBe(DAMAGE_TARGET_DEALT);
        expect(target.stats.totalHealthLost).toBe(DAMAGE_ATTACKER_DEALT);
    });
});

describe('rollDice', () => {
    let rollDiceSpy: jest.SpyInstance;

    beforeEach(() => {
        rollDiceSpy = jest.spyOn(GameCombatInfoUtils, 'rollDice');
        rollDiceSpy.mockRestore();
    });

    afterEach(() => {
        rollDiceSpy = jest.spyOn(GameCombatInfoUtils, 'rollDice');
    });

    it('should map minimum and maximum random values to 1 and sides inclusive (boundary faces)', () => {
        const randomSpy = jest.spyOn(Math, 'random');
        randomSpy.mockReturnValue(0);
        expect(GameCombatInfoUtils.rollDice(DIE_SIDES_SIX)).toBe(1);
        randomSpy.mockReturnValue(RANDOM_MAX_APPROACHING_ONE);
        expect(GameCombatInfoUtils.rollDice(DIE_SIDES_SIX)).toBe(DIE_SIDES_SIX);
        randomSpy.mockRestore();
    });
});
