/**
 * TESTING STRATEGY (SPRINT 3 — classic game mode, combat)
 * Target: `hasUsableAction` only (`game-turn-action.utils.ts`), `GameType.Classic` mode.
 * Games and players: clones from `GameTestHelper` + copied `GameMapTestHelper.mockTiles` to mutate doors / objects
 * without touching global helpers. No HTTP or gateway calls.
 *
 * HAPPY PATHS:
 * - Cardinally adjacent enemy with `remainingActions >= 1`: at least one action (start combat).
 * - Adjacent toggleable door, no enemy in contact: usable action (other single action on the turn).
 *
 * EDGE CASES:
 * - `remainingActions === 0`: no action even if an enemy is adjacent (lower bound of the action counter).
 * - Sanctuary with `cooldown > 0`: treated as non-interactive — no action should rely solely on that object.
 */

import { hasUsableAction } from '@app/utils/game/game-turn-action.utils';
import { GameTestHelper } from '@app/game.test-helper';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { GameType } from '@common/enum/game-type.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { Game } from '@common/interface/game.interface';
import { Player, PlayerSpecs, PlayerState, PlayerStats } from '@common/interface/player.interface';
import { GameMapTestHelper } from '@common/game-map.test-helper';
import { Coordinate } from '@common/interface/coordinate.interface';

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

const classicGame = (players: Player[]): Game => ({
    ...GameTestHelper.mockGameWithId('turn-action'),
    gameMap: { ...GameMapTestHelper.mockGameMap, gameType: GameType.Classic },
    players,
});

describe('hasUsableAction', () => {
    it('should return true when the player has an action and an enemy is cardinally adjacent', () => {
        const p1 = clonePlayer(GameTestHelper.mockHostPlayer, {
            state: { ...GameTestHelper.mockHostPlayer.state, ...at({ x: 0, y: 0 }), remainingActions: 1 },
        });
        const p2 = clonePlayer(GameTestHelper.mockPlayer, {
            state: { ...GameTestHelper.mockPlayer.state, ...at({ x: 0, y: 1 }) },
        });
        const game = classicGame([p1, p2]);

        expect(hasUsableAction(game, p1)).toBe(true);
    });

    it('should return false when remainingActions is 0 even if an enemy is adjacent', () => {
        const p1 = clonePlayer(GameTestHelper.mockHostPlayer, {
            state: { ...GameTestHelper.mockHostPlayer.state, ...at({ x: 0, y: 0 }), remainingActions: 0 },
        });
        const p2 = clonePlayer(GameTestHelper.mockPlayer, {
            state: { ...GameTestHelper.mockPlayer.state, ...at({ x: 0, y: 1 }) },
        });
        const game = classicGame([p1, p2]);

        expect(hasUsableAction(game, p1)).toBe(false);
    });

    it('should return true when a neighbor has a toggleable door and no enemy is adjacent', () => {
        const tiles = GameMapTestHelper.mockTiles.map((row) => row.map((t) => ({ ...t })));
        tiles[0][1] = { terrainType: MapTerrainType.ClosedDoor, object: undefined };
        const p1 = clonePlayer(GameTestHelper.mockHostPlayer, {
            state: { ...GameTestHelper.mockHostPlayer.state, ...at({ x: 0, y: 0 }), remainingActions: 1 },
        });
        const p2 = clonePlayer(GameTestHelper.mockPlayer, {
            state: { ...GameTestHelper.mockPlayer.state, ...at({ x: 1, y: 1 }) },
        });
        const game: Game = {
            ...classicGame([p1, p2]),
            gameMap: { ...GameMapTestHelper.mockGameMap, gameType: GameType.Classic, tiles },
        };

        expect(hasUsableAction(game, p1)).toBe(true);
    });

    it('should return false when the only adjacent interactable is a sanctuary on cooldown', () => {
        const tiles = GameMapTestHelper.mockTiles.map((row) => row.map((t) => ({ ...t })));
        tiles[0][1] = {
            terrainType: MapTerrainType.Ground,
            object: { type: MapObjectType.HealthSanctuary, cooldown: 3 },
        };
        const p1 = clonePlayer(GameTestHelper.mockHostPlayer, {
            state: { ...GameTestHelper.mockHostPlayer.state, ...at({ x: 0, y: 0 }), remainingActions: 1 },
        });
        const game: Game = {
            ...classicGame([p1]),
            gameMap: { ...GameMapTestHelper.mockGameMap, gameType: GameType.Classic, tiles },
        };

        expect(hasUsableAction(game, p1)).toBe(false);
    });

    it('should return false when combat sanctuary is adjacent and player has active bonus', () => {
        const tiles = GameMapTestHelper.mockTiles.map((row) => row.map((t) => ({ ...t })));
        tiles[0][1] = {
            terrainType: MapTerrainType.Ground,
            object: { type: MapObjectType.CombatSanctuary, cooldown: 0 },
        };
        const p1 = clonePlayer(GameTestHelper.mockHostPlayer, {
            state: {
                ...GameTestHelper.mockHostPlayer.state,
                ...at({ x: 0, y: 0 }),
                remainingActions: 1,
                combatSanctuaryBonus: {
                    isActive: true,
                    value: 1,
                    turnsRemaining: 1,
                },
            },
        });
        const game: Game = {
            ...classicGame([p1]),
            gameMap: { ...GameMapTestHelper.mockGameMap, gameType: GameType.Classic, tiles },
        };

        expect(hasUsableAction(game, p1)).toBe(false);
    });

    it('should return true when combat sanctuary is adjacent and player has no active bonus', () => {
        const tiles = GameMapTestHelper.mockTiles.map((row) => row.map((t) => ({ ...t })));
        tiles[0][1] = {
            terrainType: MapTerrainType.Ground,
            object: { type: MapObjectType.CombatSanctuary, cooldown: 0 },
        };
        const p1 = clonePlayer(GameTestHelper.mockHostPlayer, {
            state: {
                ...GameTestHelper.mockHostPlayer.state,
                ...at({ x: 0, y: 0 }),
                remainingActions: 1,
                combatSanctuaryBonus: undefined,
            },
        });
        const game: Game = {
            ...classicGame([p1]),
            gameMap: { ...GameMapTestHelper.mockGameMap, gameType: GameType.Classic, tiles },
        };

        expect(hasUsableAction(game, p1)).toBe(true);
    });
});
