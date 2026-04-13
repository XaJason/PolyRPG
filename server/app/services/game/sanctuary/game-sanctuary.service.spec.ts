/* eslint-disable max-lines -- Test files are allowed to be long */
/**
 * TESTING STRATEGY (SPRINT 3 — classic game mode, sanctuaries)
 * Target: `GameSanctuaryService` — `handleSanctuaryInteraction`, `updateEndingPlayerCombatSanctuaryBonus`,
 * `decrementSanctuaryCooldowns`.
 * Mocks: `GameStoreService.getFullGame` / `updateGame`, `PlayerService` (socket ↔ player),
 * `SocketEmitService.emitLog` / `emitActionResultMessage`, `EventEmitter2.emitAsync`.
 * Data: `GameTestHelper` + `GameMapTestHelper`, custom 4×4 tiles for 2×2 sanctuary blocks.
 *
 * HAPPY PATHS:
 * - Health sanctuary (normal): heal, cooldown, persist, log + action message.
 * - Combat sanctuary: apply attack/defense bonus when none active.
 * - Bonus expiry: last turn clears stats; otherwise decrements `turnsRemaining`.
 * - Cooldown tick: sanctuary tiles decrement; other objects unchanged.
 *
 * EDGE CASES:
 * - Socket / turn / position / actions / cooldown guards (no `updateGame`).
 * - Combat bonus already active: no stat stack.
 * - Double-or-nothing: multiplier 0 vs 2 via `Math.random`.
 * - `EndTurn` when no moves remain and no usable actions after interaction.
 *
 * Test descriptions were drafted with AI assistance.
 */

import {
    DOUBLE_OR_NOTHING_SUCCESS_RATE,
    SANCTUARY_COMBAT_BONUS_PER_STACK,
    SANCTUARY_COMBAT_BONUS_TURNS,
    SANCTUARY_COOLDOWN_TURNS,
    SANCTUARY_HEAL_PER_STACK,
    SANCTUARY_INTERACTION_ACTION_COST,
} from '@app/constants/game-sanctuary.constants';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { GameTestHelper } from '@app/game.test-helper';
import { GameSanctuaryService } from '@app/services/game/sanctuary/game-sanctuary.service';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { Direction } from '@common/enum/direction.enum';
import { GameType } from '@common/enum/game-type.enum';
import { MapObjectType } from '@common/enum/map-object-type.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { SanctuaryInteractionMode } from '@common/enum/sanctuary-interaction-mode.enum';
import { GameMapTestHelper } from '@common/game-map.test-helper';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { MapObject, Tile } from '@common/interface/tile.interface';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Test, TestingModule } from '@nestjs/testing';

const GAME_ID = 'sanctuary-spec-game';
const SOCKET_ID = 'socket-sanctuary';

const hostId = GameTestHelper.mockHostPlayer.id;

function groundTile(): Tile {
    return { terrainType: MapTerrainType.Ground, object: undefined };
}

function buildTiles4x4WithSanctuary(sanctuaryType: MapObjectType.HealthSanctuary | MapObjectType.CombatSanctuary): Tile[][] {
    const rows = 4;
    const cols = 4;
    const tiles: Tile[][] = Array.from({ length: rows }, () => Array.from({ length: cols }, () => groundTile()));
    const origin: Coordinate = { x: 1, y: 1 };
    const sanctuaryCoords: Coordinate[] = [
        { x: 1, y: 1 },
        { x: 2, y: 1 },
        { x: 1, y: 2 },
        { x: 2, y: 2 },
    ];
    const mapObjectBase: MapObject = {
        type: sanctuaryType,
        cooldown: 0,
        origin,
    };
    for (const c of sanctuaryCoords) {
        tiles[c.x][c.y] = {
            terrainType: MapTerrainType.Ground,
            object: { ...mapObjectBase, type: sanctuaryType },
        };
    }
    return tiles;
}

function createGame(overrides: Partial<Game> = {}): Game {
    const host: Player = {
        ...GameTestHelper.mockHostPlayer,
        specs: { ...GameTestHelper.mockHostPlayer.specs },
        state: {
            ...GameTestHelper.mockHostPlayer.state,
            position: { x: 0, y: 1 },
            remainingActions: SANCTUARY_INTERACTION_ACTION_COST,
            remainingMoves: 5,
            remainingHealth: GameTestHelper.mockHostPlayer.specs.health,
        },
    };
    return {
        ...GameTestHelper.mockGameWithId(GAME_ID),
        currentPlayerIndex: 0,
        turnOrder: [hostId, GameTestHelper.mockPlayer.id],
        players: [host, GameTestHelper.mockPlayer],
        gameMap: {
            ...GameMapTestHelper.mockGameMap,
            gameType: GameType.Classic,
            tiles: buildTiles4x4WithSanctuary(MapObjectType.HealthSanctuary),
        },
        ...overrides,
    };
}

function tilesHaveCooldown(tiles: Tile[][], expected: number): boolean {
    for (const row of tiles) {
        for (const tile of row) {
            const o = tile.object;
            if (!o) continue;
            if (o.type !== MapObjectType.HealthSanctuary && o.type !== MapObjectType.CombatSanctuary) continue;
            if (o.cooldown === expected) return true;
        }
    }
    return false;
}

describe('handleSanctuaryInteraction', () => {
    let service: GameSanctuaryService;
    let gameStoreService: jest.Mocked<Pick<GameStoreService, 'getFullGame' | 'updateGame'>>;
    let playerService: jest.Mocked<Pick<PlayerService, 'getPlayerAndGameFromSocketId' | 'getSocketIdFromPlayerId'>>;
    let socketEmitService: jest.Mocked<Pick<SocketEmitService, 'emitLog' | 'emitActionResultMessage'>>;
    let eventEmitter: jest.Mocked<Pick<EventEmitter2, 'emitAsync'>>;

    const basePayload = () => ({
        gameId: GAME_ID,
        playerId: hostId,
        socketId: SOCKET_ID,
        direction: Direction.Down,
        mode: SanctuaryInteractionMode.Normal,
    });

    beforeEach(async () => {
        gameStoreService = {
            getFullGame: jest.fn(),
            updateGame: jest.fn().mockResolvedValue(undefined),
        };

        playerService = {
            getPlayerAndGameFromSocketId: jest.fn().mockReturnValue({ gameId: GAME_ID, playerId: hostId }),
            getSocketIdFromPlayerId: jest.fn().mockReturnValue(SOCKET_ID),
        };

        socketEmitService = {
            emitLog: jest.fn(),
            emitActionResultMessage: jest.fn(),
        };

        eventEmitter = {
            emitAsync: jest.fn().mockResolvedValue(undefined),
        } as unknown as typeof eventEmitter;

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                GameSanctuaryService,
                { provide: GameStoreService, useValue: gameStoreService },
                { provide: PlayerService, useValue: playerService },
                { provide: SocketEmitService, useValue: socketEmitService },
                { provide: EventEmitter2, useValue: eventEmitter },
            ],
        }).compile();

        service = module.get(GameSanctuaryService);
    });

    it('should return without loading the game when the socket does not match the player', async () => {
        playerService.getPlayerAndGameFromSocketId.mockReturnValue(null);

        await service.handleSanctuaryInteraction(basePayload());

        expect(gameStoreService.getFullGame).not.toHaveBeenCalled();
        expect(gameStoreService.updateGame).not.toHaveBeenCalled();
    });

    it('should return without updating when the player is not found in the game', async () => {
        gameStoreService.getFullGame.mockResolvedValue({
            ...createGame(),
            players: [GameTestHelper.mockPlayer],
        } as Awaited<ReturnType<GameStoreService['getFullGame']>>);

        await service.handleSanctuaryInteraction(basePayload());

        expect(gameStoreService.updateGame).not.toHaveBeenCalled();
    });

    it('should return when it is not the player turn', async () => {
        gameStoreService.getFullGame.mockResolvedValue({
            ...createGame(),
            currentPlayerIndex: 1,
        } as Awaited<ReturnType<GameStoreService['getFullGame']>>);

        await service.handleSanctuaryInteraction(basePayload());

        expect(gameStoreService.updateGame).not.toHaveBeenCalled();
    });

    it('should return when the player has no position', async () => {
        const game = createGame();
        game.players[0].state.position = undefined;
        gameStoreService.getFullGame.mockResolvedValue(game as Awaited<ReturnType<GameStoreService['getFullGame']>>);

        await service.handleSanctuaryInteraction(basePayload());

        expect(gameStoreService.updateGame).not.toHaveBeenCalled();
    });

    it('should return when remaining actions are insufficient', async () => {
        const game = createGame();
        game.players[0].state.remainingActions = 0;
        gameStoreService.getFullGame.mockResolvedValue(game as Awaited<ReturnType<GameStoreService['getFullGame']>>);

        await service.handleSanctuaryInteraction(basePayload());

        expect(gameStoreService.updateGame).not.toHaveBeenCalled();
    });

    it('should return when the target tile has no active sanctuary (cooldown)', async () => {
        const game = createGame();
        const tiles = buildTiles4x4WithSanctuary(MapObjectType.HealthSanctuary);
        tiles[1][1].object = {
            type: MapObjectType.HealthSanctuary,
            cooldown: 1,
            origin: { x: 1, y: 1 },
        };
        game.gameMap.tiles = tiles;
        gameStoreService.getFullGame.mockResolvedValue(game as Awaited<ReturnType<GameStoreService['getFullGame']>>);

        await service.handleSanctuaryInteraction(basePayload());

        expect(gameStoreService.updateGame).not.toHaveBeenCalled();
    });

    it('should heal on health sanctuary (normal mode), spend an action, set cooldown, persist, and emit log + action message', async () => {
        const game = createGame();
        game.players[0].state.remainingHealth = 1;
        gameStoreService.getFullGame.mockResolvedValue(game as Awaited<ReturnType<GameStoreService['getFullGame']>>);

        await service.handleSanctuaryInteraction(basePayload());

        expect(gameStoreService.updateGame).toHaveBeenCalledTimes(1);
        const updated = gameStoreService.updateGame.mock.calls[0][0] as Game;
        const updatedPlayer = updated.players.find((p: Player) => p.id === hostId);
        expect(updatedPlayer?.state.remainingActions).toBe(0);
        expect(updatedPlayer?.state.remainingHealth).toBe(1 + SANCTUARY_HEAL_PER_STACK);

        expect(tilesHaveCooldown(updated.gameMap.tiles, SANCTUARY_COOLDOWN_TURNS)).toBe(true);

        expect(socketEmitService.emitLog).toHaveBeenCalledWith(
            GAME_ID,
            expect.objectContaining({
                log: expect.objectContaining({
                    text: expect.stringContaining('sanctuaire de santé'),
                }),
            }),
        );
        expect(socketEmitService.emitActionResultMessage).toHaveBeenCalledWith(
            SOCKET_ID,
            expect.objectContaining({ message: expect.stringContaining('vie') }),
        );
    });

    it('should apply combat sanctuary bonus when no combat bonus is active', async () => {
        const game = createGame({
            gameMap: {
                ...GameMapTestHelper.mockGameMap,
                gameType: GameType.Classic,
                tiles: buildTiles4x4WithSanctuary(MapObjectType.CombatSanctuary),
            },
        });
        game.players[0].state.combatSanctuaryBonus = undefined;
        gameStoreService.getFullGame.mockResolvedValue(game as Awaited<ReturnType<GameStoreService['getFullGame']>>);

        await service.handleSanctuaryInteraction(basePayload());

        const updated = gameStoreService.updateGame.mock.calls[0][0] as Game;
        const updatedPlayer = updated.players.find((p: Player) => p.id === hostId);
        expect(updatedPlayer?.specs.attack).toBe(GameTestHelper.mockHostPlayer.specs.attack + SANCTUARY_COMBAT_BONUS_PER_STACK);
        expect(updatedPlayer?.specs.defense).toBe(GameTestHelper.mockHostPlayer.specs.defense + SANCTUARY_COMBAT_BONUS_PER_STACK);
        expect(updatedPlayer?.state.combatSanctuaryBonus).toEqual({
            isActive: true,
            value: SANCTUARY_COMBAT_BONUS_PER_STACK,
            turnsRemaining: SANCTUARY_COMBAT_BONUS_TURNS,
        });
        expect(socketEmitService.emitActionResultMessage).toHaveBeenCalledWith(
            SOCKET_ID,
            expect.objectContaining({ message: expect.stringContaining('Vous avez gagné un bonus') }),
        );
    });

    it.each([
        { sanctuaryType: MapObjectType.HealthSanctuary, description: 'health sanctuary' },
        { sanctuaryType: MapObjectType.CombatSanctuary, description: 'combat sanctuary' },
    ])('should set the cooldown on the sanctuary tile after interaction with a $description', async ({ sanctuaryType }) => {
        const game = createGame({
            gameMap: {
                ...GameMapTestHelper.mockGameMap,
                gameType: GameType.Classic,
                tiles: buildTiles4x4WithSanctuary(sanctuaryType as MapObjectType.HealthSanctuary | MapObjectType.CombatSanctuary),
            },
        });
        gameStoreService.getFullGame.mockResolvedValue(game as Awaited<ReturnType<GameStoreService['getFullGame']>>);

        await service.handleSanctuaryInteraction(basePayload());

        const updated = gameStoreService.updateGame.mock.calls[0][0] as Game;
        expect(tilesHaveCooldown(updated.gameMap.tiles, SANCTUARY_COOLDOWN_TURNS)).toBe(true);
    });

    it('should not stack combat sanctuary bonus while a bonus is already active', async () => {
        const game = createGame({
            gameMap: {
                ...GameMapTestHelper.mockGameMap,
                gameType: GameType.Classic,
                tiles: buildTiles4x4WithSanctuary(MapObjectType.CombatSanctuary),
            },
        });
        const attackBefore = game.players[0].specs.attack;
        game.players[0].state.combatSanctuaryBonus = {
            isActive: true,
            value: 2,
            turnsRemaining: 1,
        };
        gameStoreService.getFullGame.mockResolvedValue(game as Awaited<ReturnType<GameStoreService['getFullGame']>>);

        await service.handleSanctuaryInteraction(basePayload());

        const updated = gameStoreService.updateGame.mock.calls[0][0] as Game;
        const updatedPlayer = updated.players.find((p: Player) => p.id === hostId);
        expect(updatedPlayer?.specs.attack).toBe(attackBefore);
        expect(updatedPlayer?.state.combatSanctuaryBonus?.value).toBe(2);
    });

    it('should use double-or-nothing multiplier 0 when random fails', async () => {
        const game = createGame();
        gameStoreService.getFullGame.mockResolvedValue(game as Awaited<ReturnType<GameStoreService['getFullGame']>>);
        jest.spyOn(Math, 'random').mockReturnValue(DOUBLE_OR_NOTHING_SUCCESS_RATE);

        await service.handleSanctuaryInteraction({
            ...basePayload(),
            mode: SanctuaryInteractionMode.DoubleOrNothing,
        });

        const updated = gameStoreService.updateGame.mock.calls[0][0] as Game;
        const updatedPlayer = updated.players.find((p: Player) => p.id === hostId);
        expect(updatedPlayer?.state.remainingHealth).toBe(game.players[0].state.remainingHealth);

        expect(socketEmitService.emitLog).toHaveBeenCalledWith(
            GAME_ID,
            expect.objectContaining({
                log: expect.objectContaining({
                    text: expect.stringContaining('sans effet'),
                }),
            }),
        );
        expect(socketEmitService.emitActionResultMessage).toHaveBeenCalledWith(
            SOCKET_ID,
            expect.objectContaining({ message: expect.stringContaining("n'avez pas gagné de points de vie") }),
        );

        jest.restoreAllMocks();
    });

    it('should emit a failure result message for combat sanctuary when double-or-nothing fails', async () => {
        const game = createGame({
            gameMap: {
                ...GameMapTestHelper.mockGameMap,
                gameType: GameType.Classic,
                tiles: buildTiles4x4WithSanctuary(MapObjectType.CombatSanctuary),
            },
        });
        gameStoreService.getFullGame.mockResolvedValue(game as Awaited<ReturnType<GameStoreService['getFullGame']>>);
        jest.spyOn(Math, 'random').mockReturnValue(DOUBLE_OR_NOTHING_SUCCESS_RATE);

        await service.handleSanctuaryInteraction({
            ...basePayload(),
            mode: SanctuaryInteractionMode.DoubleOrNothing,
        });

        expect(socketEmitService.emitActionResultMessage).toHaveBeenCalledWith(
            SOCKET_ID,
            expect.objectContaining({ message: expect.stringContaining("n'avez pas gagné de bonus") }),
        );

        jest.restoreAllMocks();
    });

    it('should use double-or-nothing multiplier 2 when random succeeds', async () => {
        const game = createGame();
        game.players[0].state.remainingHealth = 1;
        gameStoreService.getFullGame.mockResolvedValue(game as Awaited<ReturnType<GameStoreService['getFullGame']>>);
        jest.spyOn(Math, 'random').mockReturnValue(0);

        await service.handleSanctuaryInteraction({
            ...basePayload(),
            mode: SanctuaryInteractionMode.DoubleOrNothing,
        });

        const updated = gameStoreService.updateGame.mock.calls[0][0] as Game;
        const updatedPlayer = updated.players.find((p: Player) => p.id === hostId);
        expect(updatedPlayer?.state.remainingHealth).toBe(1 + SANCTUARY_HEAL_PER_STACK * 2);

        jest.restoreAllMocks();
    });

    it('should emit internal EndTurn when there are no reachable moves and no usable actions left', async () => {
        const game = createGame();
        game.players[0].state.remainingMoves = 0;
        gameStoreService.getFullGame.mockResolvedValue(game as Awaited<ReturnType<GameStoreService['getFullGame']>>);

        await service.handleSanctuaryInteraction(basePayload());

        expect(eventEmitter.emitAsync).toHaveBeenCalledWith(
            DomainEvents.EndTurn,
            expect.objectContaining({
                gameId: GAME_ID,
                playerId: hostId,
                socketId: SOCKET_ID,
            }),
        );
    });

    it('should not emit EndTurn when the player can still move after interacting', async () => {
        const game = createGame();
        game.players[0].state.remainingMoves = 3;
        gameStoreService.getFullGame.mockResolvedValue(game as Awaited<ReturnType<GameStoreService['getFullGame']>>);

        await service.handleSanctuaryInteraction(basePayload());

        expect(eventEmitter.emitAsync).not.toHaveBeenCalledWith(DomainEvents.EndTurn, expect.objectContaining({ gameId: GAME_ID, playerId: hostId }));
    });
});

describe('updateEndingPlayerCombatSanctuaryBonus', () => {
    let service: GameSanctuaryService;
    let gameStoreService: jest.Mocked<Pick<GameStoreService, 'getFullGame' | 'updateGame'>>;
    let playerService: jest.Mocked<Pick<PlayerService, 'getPlayerAndGameFromSocketId' | 'getSocketIdFromPlayerId'>>;
    let socketEmitService: jest.Mocked<Pick<SocketEmitService, 'emitLog' | 'emitActionResultMessage'>>;
    let eventEmitter: jest.Mocked<Pick<EventEmitter2, 'emitAsync'>>;

    beforeEach(async () => {
        gameStoreService = {
            getFullGame: jest.fn(),
            updateGame: jest.fn().mockResolvedValue(undefined),
        };

        playerService = {
            getPlayerAndGameFromSocketId: jest.fn(),
            getSocketIdFromPlayerId: jest.fn(),
        };

        socketEmitService = {
            emitLog: jest.fn(),
            emitActionResultMessage: jest.fn(),
        };

        eventEmitter = {
            emitAsync: jest.fn().mockResolvedValue(undefined),
        } as unknown as typeof eventEmitter;

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                GameSanctuaryService,
                { provide: GameStoreService, useValue: gameStoreService },
                { provide: PlayerService, useValue: playerService },
                { provide: SocketEmitService, useValue: socketEmitService },
                { provide: EventEmitter2, useValue: eventEmitter },
            ],
        }).compile();

        service = module.get(GameSanctuaryService);
    });

    it('should do nothing when there is no active combat sanctuary bonus', () => {
        const player: Player = {
            ...GameTestHelper.mockHostPlayer,
            state: {
                ...GameTestHelper.mockHostPlayer.state,
                combatSanctuaryBonus: undefined,
            },
        };
        const attack = player.specs.attack;

        service.updateEndingPlayerCombatSanctuaryBonus(player);

        expect(player.specs.attack).toBe(attack);
        expect(player.state.combatSanctuaryBonus).toBeUndefined();
    });

    it('should decrement turns and clear bonus when the last turn elapses', () => {
        const bonusValue = 3;
        const player: Player = {
            ...GameTestHelper.mockHostPlayer,
            specs: {
                ...GameTestHelper.mockHostPlayer.specs,
                attack: GameTestHelper.mockHostPlayer.specs.attack + bonusValue,
                defense: GameTestHelper.mockHostPlayer.specs.defense + bonusValue,
            },
            state: {
                ...GameTestHelper.mockHostPlayer.state,
                combatSanctuaryBonus: {
                    isActive: true,
                    value: bonusValue,
                    turnsRemaining: 1,
                },
            },
        };

        service.updateEndingPlayerCombatSanctuaryBonus(player);

        expect(player.specs.attack).toBe(GameTestHelper.mockHostPlayer.specs.attack);
        expect(player.specs.defense).toBe(GameTestHelper.mockHostPlayer.specs.defense);
        expect(player.state.combatSanctuaryBonus).toBeUndefined();
    });

    it('should only decrement turnsRemaining when bonus turns remain', () => {
        const player: Player = {
            ...GameTestHelper.mockHostPlayer,
            state: {
                ...GameTestHelper.mockHostPlayer.state,
                combatSanctuaryBonus: {
                    isActive: true,
                    value: 2,
                    turnsRemaining: 2,
                },
            },
        };

        service.updateEndingPlayerCombatSanctuaryBonus(player);

        expect(player.state.combatSanctuaryBonus).toEqual({
            isActive: true,
            value: 2,
            turnsRemaining: 1,
        });
    });
});

describe('decrementSanctuaryCooldowns', () => {
    let service: GameSanctuaryService;
    let gameStoreService: jest.Mocked<Pick<GameStoreService, 'getFullGame' | 'updateGame'>>;
    let playerService: jest.Mocked<Pick<PlayerService, 'getPlayerAndGameFromSocketId' | 'getSocketIdFromPlayerId'>>;
    let socketEmitService: jest.Mocked<Pick<SocketEmitService, 'emitLog' | 'emitActionResultMessage'>>;
    let eventEmitter: jest.Mocked<Pick<EventEmitter2, 'emitAsync'>>;

    beforeEach(async () => {
        gameStoreService = {
            getFullGame: jest.fn(),
            updateGame: jest.fn().mockResolvedValue(undefined),
        };

        playerService = {
            getPlayerAndGameFromSocketId: jest.fn(),
            getSocketIdFromPlayerId: jest.fn(),
        };

        socketEmitService = {
            emitLog: jest.fn(),
            emitActionResultMessage: jest.fn(),
        };

        eventEmitter = {
            emitAsync: jest.fn().mockResolvedValue(undefined),
        } as unknown as typeof eventEmitter;

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                GameSanctuaryService,
                { provide: GameStoreService, useValue: gameStoreService },
                { provide: PlayerService, useValue: playerService },
                { provide: SocketEmitService, useValue: socketEmitService },
                { provide: EventEmitter2, useValue: eventEmitter },
            ],
        }).compile();

        service = module.get(GameSanctuaryService);
    });

    it('should decrement cooldown on sanctuary tiles and ignore non-sanctuary objects', () => {
        const tiles: Tile[][] = [
            [
                {
                    terrainType: MapTerrainType.Ground,
                    object: { type: MapObjectType.HealthSanctuary, cooldown: 2, origin: { x: 0, y: 0 } },
                },
                { terrainType: MapTerrainType.Ground, object: { type: MapObjectType.StartPoint, cooldown: 0 } },
            ],
            [
                groundTile(),
                {
                    terrainType: MapTerrainType.Ground,
                    object: { type: MapObjectType.CombatSanctuary, cooldown: 0, origin: { x: 1, y: 1 } },
                },
            ],
        ];
        const game = createGame({
            gameMap: { ...GameMapTestHelper.mockGameMap, tiles },
        });

        service.decrementSanctuaryCooldowns(game);

        expect(tiles[0][0].object?.cooldown).toBe(1);
        expect(tiles[1][1].object?.cooldown).toBe(0);
    });
});
