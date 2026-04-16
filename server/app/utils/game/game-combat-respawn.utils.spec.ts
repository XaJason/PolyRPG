/**
 * TESTING STRATEGY (SPRINT 3 — classic game mode, combat)
 * Tests respawn helpers: full heal to `specs.health` and placement on start or nearest passable
 * tile when the start is blocked by another combatant (BFS from `findNearestTile`).
 *
 * EDGE CASE:
 * - Start occupied by someone else: loser must respawn on another free tile (closest), not on an enemy.
 *
 * Test descriptions were drafted with AI assistance.
 */

import { findRespawnPosition, respawnPlayer } from '@app/utils/game/game-combat-respawn.utils';
import { GameTestHelper } from '@app/game.test-helper';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { Tile } from '@common/interface/tile.interface';
import { GameMapTestHelper } from '@common/game-map.test-helper';
import { Coordinate } from '@common/interface/coordinate.interface';

const ground = (): Tile => ({ terrainType: MapTerrainType.Ground, object: undefined });

const makeGrid = (rows: number, cols: number): Tile[][] => Array.from({ length: rows }, () => Array.from({ length: cols }, ground));

const makePlayer = (id: string, name: string, pos: Coordinate, start: Coordinate): Player => ({
    ...GameTestHelper.mockHostPlayer,
    id,
    name,
    state: {
        ...GameTestHelper.mockHostPlayer.state,
        position: pos,
        startingPoint: start,
        remainingHealth: 1,
    },
});

describe('respawnPlayer', () => {
    it('should restore health to max and move to the starting tile when it is free', () => {
        const loser = makePlayer('loser', 'Loser', { x: 1, y: 1 }, { x: 0, y: 0 });
        const tiles = makeGrid(2, 2);
        const game: Game = {
            ...GameTestHelper.mockGameWithId('respawn-1'),
            players: [loser],
            gameMap: {
                ...GameMapTestHelper.mockGameMap,
                tiles,
            },
        };

        respawnPlayer(loser, game);

        expect(loser.state.remainingHealth).toBe(loser.specs.health);
        expect(loser.state.position).toEqual({ x: 0, y: 0 });
    });
});

describe('findRespawnPosition', () => {
    it('should choose the nearest free tile when the start tile is occupied by another player', () => {
        const loser = makePlayer('loser', 'Loser', { x: 1, y: 1 }, { x: 0, y: 0 });
        const blocker = makePlayer('blocker', 'Blocker', { x: 0, y: 0 }, { x: 1, y: 1 });
        const tiles = makeGrid(2, 2);
        const game: Game = {
            ...GameTestHelper.mockGameWithId('respawn-2'),
            players: [loser, blocker],
            gameMap: {
                ...GameMapTestHelper.mockGameMap,
                tiles,
            },
        };

        const pos = findRespawnPosition(loser, game);

        expect(pos).not.toEqual({ x: 0, y: 0 });
        expect([
            { x: 0, y: 1 },
            { x: 1, y: 0 },
        ]).toContainEqual(pos);
    });

    it('should keep current position when the player has no starting point', () => {
        const baseLoser = makePlayer('loser', 'Loser', { x: 1, y: 1 }, { x: 0, y: 0 });
        const loserWithoutStart = {
            ...baseLoser,
            state: {
                ...baseLoser.state,
                startingPoint: undefined,
            },
        } as Player;
        const tiles = makeGrid(2, 2);
        const game: Game = {
            ...GameTestHelper.mockGameWithId('respawn-3'),
            players: [loserWithoutStart],
            gameMap: {
                ...GameMapTestHelper.mockGameMap,
                tiles,
            },
        };

        const pos = findRespawnPosition(loserWithoutStart, game);

        expect(pos).toEqual({ x: 1, y: 1 });
    });

    it('should fallback to starting point when no free respawn tile exists', () => {
        const loser = makePlayer('loser', 'Loser', { x: 1, y: 1 }, { x: 0, y: 0 });
        const blockerA = makePlayer('blocker-a', 'Blocker A', { x: 0, y: 0 }, { x: 0, y: 0 });
        const blockerB = makePlayer('blocker-b', 'Blocker B', { x: 0, y: 1 }, { x: 0, y: 1 });
        const blockerC = makePlayer('blocker-c', 'Blocker C', { x: 1, y: 0 }, { x: 1, y: 0 });
        const blockerD = makePlayer('blocker-d', 'Blocker D', { x: 1, y: 1 }, { x: 1, y: 1 });
        const tiles = makeGrid(2, 2);
        const game: Game = {
            ...GameTestHelper.mockGameWithId('respawn-4'),
            players: [loser, blockerA, blockerB, blockerC, blockerD],
            gameMap: {
                ...GameMapTestHelper.mockGameMap,
                tiles,
            },
        };

        const pos = findRespawnPosition(loser, game);

        expect(pos).toEqual({ x: 0, y: 0 });
    });
});
