/**
 * TESTING STRATEGY (SPRINT 3 — classic game mode, combat)
 * Target: `resolveCombatTarget`, `cannotAttack`, `resolveTargetPlayer` (`game-combat-targeting.utils.ts`).
 * Data: minimal `Game` (2×2) via `GameTestHelper.mockGameWithId` + `state.position`; no socket layer.
 *
 * HAPPY PATHS:
 * - Enemy on a cardinally adjacent tile; `resolveTargetPlayer` with direction toward that tile.
 * - `cannotAttack` is false when the active player has at least one action and it is their turn.
 *
 * EDGE CASES / REJECTIONS:
 * - Same `team` (ally): no target (anti friendly-fire).
 * - Diagonal offset: no melee attack per cardinal rules.
 * - Attacker `null`, wrong turn, or `remainingActions === 0`: `cannotAttack` true.
 * - Direction toward empty or out-of-bounds tile: no target player — avoids invalid access.
 *
 * Test descriptions were drafted with AI assistance.
 */

import { PlayerActionPayloadDto } from '@app/model/dto/socket/socket-game-action.payload.dto';
import { cannotAttack, resolveCombatTarget, resolveTargetPlayer } from '@app/utils/game/game-combat-targeting.utils';
import { GameTestHelper } from '@app/game.test-helper';
import { Direction } from '@common/enum/direction.enum';
import { Game } from '@common/interface/game.interface';
import { Player, PlayerSpecs, PlayerState, PlayerStats } from '@common/interface/player.interface';
import { GameMapTestHelper } from '@common/game-map.test-helper';
import { Coordinate } from '@common/interface/coordinate.interface';

const makeGame = (players: Player[], currentPlayerIndex = 0): Game => ({
    ...GameTestHelper.mockGameWithId('game-targeting'),
    gameMap: { ...GameMapTestHelper.mockGameMap },
    players,
    currentPlayerIndex,
    turnOrder: players.map((p) => p.id),
});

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

const at = (position: Coordinate): Partial<PlayerState> => ({ position });

describe('resolveCombatTarget', () => {
    it('should return the adjacent enemy on a cardinal direction', () => {
        const p1 = clonePlayer(GameTestHelper.mockHostPlayer, { state: { ...GameTestHelper.mockHostPlayer.state, ...at({ x: 0, y: 0 }) } });
        const p2 = clonePlayer(GameTestHelper.mockPlayer, { state: { ...GameTestHelper.mockPlayer.state, ...at({ x: 0, y: 1 }) } });
        const game = makeGame([p1, p2]);

        expect(resolveCombatTarget(p1, { x: 0, y: 1 }, game)).toBe(p2);
    });

    it('should return null when the target is on the same team (ally)', () => {
        const p1 = clonePlayer(GameTestHelper.mockHostPlayer, {
            team: 0,
            state: { ...GameTestHelper.mockHostPlayer.state, ...at({ x: 0, y: 0 }) },
        });
        const p2 = clonePlayer(GameTestHelper.mockPlayer, {
            team: 0,
            state: { ...GameTestHelper.mockPlayer.state, ...at({ x: 0, y: 1 }) },
        });
        const game = makeGame([p1, p2]);

        expect(resolveCombatTarget(p1, { x: 0, y: 1 }, game)).toBeNull();
    });

    it('should return null when the offset is diagonal rather than cardinal', () => {
        const p1 = clonePlayer(GameTestHelper.mockHostPlayer, { state: { ...GameTestHelper.mockHostPlayer.state, ...at({ x: 0, y: 0 }) } });
        const p2 = clonePlayer(GameTestHelper.mockPlayer, { state: { ...GameTestHelper.mockPlayer.state, ...at({ x: 1, y: 1 }) } });
        const game = makeGame([p1, p2]);

        expect(resolveCombatTarget(p1, { x: 1, y: 1 }, game)).toBeNull();
    });

    it('should return null when no player occupies the tile', () => {
        const p1 = clonePlayer(GameTestHelper.mockHostPlayer, { state: { ...GameTestHelper.mockHostPlayer.state, ...at({ x: 0, y: 0 }) } });
        const game = makeGame([p1]);

        expect(resolveCombatTarget(p1, { x: 0, y: 1 }, game)).toBeNull();
    });
});

describe('cannotAttack', () => {
    it('should return true when the attacker is null', () => {
        const game = makeGame([]);
        expect(cannotAttack(null, 'any', game)).toBe(true);
    });

    it('should return true when it is not the attacker’s turn', () => {
        const p1 = clonePlayer(GameTestHelper.mockHostPlayer, { state: { ...GameTestHelper.mockHostPlayer.state, ...at({ x: 0, y: 0 }) } });
        const p2 = clonePlayer(GameTestHelper.mockPlayer, { state: { ...GameTestHelper.mockPlayer.state, ...at({ x: 0, y: 1 }) } });
        const game = makeGame([p1, p2], 1);

        expect(cannotAttack(p1, p1.id, game)).toBe(true);
    });

    it('should return true when remainingActions is 0', () => {
        const p1 = clonePlayer(GameTestHelper.mockHostPlayer, {
            state: { ...GameTestHelper.mockHostPlayer.state, ...at({ x: 0, y: 0 }), remainingActions: 0 },
        });
        const p2 = clonePlayer(GameTestHelper.mockPlayer, { state: { ...GameTestHelper.mockPlayer.state, ...at({ x: 0, y: 1 }) } });
        const game = makeGame([p1, p2], 0);

        expect(cannotAttack(p1, p1.id, game)).toBe(true);
    });

    it('should return false when the active player has an action and is in turn', () => {
        const p1 = clonePlayer(GameTestHelper.mockHostPlayer, { state: { ...GameTestHelper.mockHostPlayer.state, ...at({ x: 0, y: 0 }) } });
        const p2 = clonePlayer(GameTestHelper.mockPlayer, { state: { ...GameTestHelper.mockPlayer.state, ...at({ x: 0, y: 1 }) } });
        const game = makeGame([p1, p2], 0);

        expect(cannotAttack(p1, p1.id, game)).toBe(false);
    });
});

describe('resolveTargetPlayer', () => {
    it('should resolve the enemy in the chosen direction', () => {
        const p1 = clonePlayer(GameTestHelper.mockHostPlayer, { state: { ...GameTestHelper.mockHostPlayer.state, ...at({ x: 0, y: 0 }) } });
        const p2 = clonePlayer(GameTestHelper.mockPlayer, { state: { ...GameTestHelper.mockPlayer.state, ...at({ x: 0, y: 1 }) } });
        const game = makeGame([p1, p2]);
        const payload: Pick<PlayerActionPayloadDto, 'direction'> = { direction: Direction.Right };

        expect(resolveTargetPlayer(p1, payload.direction, game)).toBe(p2);
    });

    it('should return null when the adjacent tile in that direction has no player', () => {
        const p1 = clonePlayer(GameTestHelper.mockHostPlayer, { state: { ...GameTestHelper.mockHostPlayer.state, ...at({ x: 0, y: 0 }) } });
        const game = makeGame([p1]);
        expect(resolveTargetPlayer(p1, Direction.Right, game)).toBeNull();
    });

    it('should return null when the direction points outside the map bounds', () => {
        const p1 = clonePlayer(GameTestHelper.mockHostPlayer, { state: { ...GameTestHelper.mockHostPlayer.state, ...at({ x: 0, y: 0 }) } });
        const p2 = clonePlayer(GameTestHelper.mockPlayer, { state: { ...GameTestHelper.mockPlayer.state, ...at({ x: 1, y: 1 }) } });
        const game = makeGame([p1, p2]);
        expect(resolveTargetPlayer(p1, Direction.Up, game)).toBeNull();
    });
});
