/* eslint-disable max-lines -- Test files are allowed to be long */
/**
 * TESTING STRATEGY (SPRINT 3 — classic game mode, combat)
 * Target: `GameCombatService` — public handlers `choosePosture`, `handleDisconnectMidFight`, and
 * private methods reached via cast (`handleForfeit`, `handleCombatOutcome`) to avoid running
 * `playerAttack` → `runCombatRounds` → `waitForPosturesOrTimeout` (no real timers, no full async loop).
 * Mocks: `GameStoreService.updateGame`, `SocketEmitService` (combat / game-over / `emitMoves`),
 * `PlayerService.getSocketIdFromPlayerId`, `WinnerService.handleGameOver`, `EventEmitter2.emitAsync`, `GameCtfService.dropFlag`.
 * Data: `GameTestHelper` + minimal `FullGame` for classic paths / victory threshold.
 *
 * HAPPY PATHS (main business rules):
 * - `choosePosture`: both postures recorded, then posture-round `resolve` is called.
 * - Mid-fight disconnect: `handleDisconnectMidFight` + `handleForfeit` notify the winner and update stats.
 * - Combat end: attacker win (resume turn, opponent respawn) or defender win (attacker `EndTurn`);
 *   tie at 0 HP; classic win at threshold → `handleGameOver`.
 *
 * EDGE CASES:
 * - Disconnect for a player not in `playersInCombat`: no forfeit (irrelevant event).
 * - `choosePosture` with no `postureSelectionContexts` entry: no-op (unknown game / desync).
 * - Forfeit: winner is not the active player → `EndTurn` instead of `ResumeTurn`.
 * - Exactly at `BATTLES_WON_VICTORY_THRESHOLD`: one more win triggers game over.
 *
 * Test descriptions were drafted with AI assistance.
 */

import { COMBAT_ADVERSARY_LEFT_MESSAGE, COMBAT_TIE_MESSAGE, COMBAT_WIN_MESSAGE, buildCombatLossMessage } from '@app/constants/game-combat.constants';
import { BATTLES_WON_VICTORY_THRESHOLD } from '@app/constants/game-logic.constants';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { PostureSelectionContext } from '@app/model/schema/posture-selection-context.interface';
import { FullGame } from '@app/model/schema/full-game.interface';
import { GameCombatService } from '@app/services/game/combat/game-combat.service';
import { GameCtfService } from '@app/services/game/ctf/game-ctf.service';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { WinnerService } from '@app/services/game/winner/winner.service';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { GameTestHelper } from '@app/game.test-helper';
import { CombatPosture } from '@common/enum/combat-posture.enum';
import { GameType } from '@common/enum/game-type.enum';
import { Game } from '@common/interface/game.interface';
import { Player, PlayerStats } from '@common/interface/player.interface';
import { Test, TestingModule } from '@nestjs/testing';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { GameMapTestHelper } from '@common/game-map.test-helper';

const GAME_ID = 'combat-spec-game';

describe('choosePosture', () => {
    let service: GameCombatService;
    let socketEmitService: jest.Mocked<Pick<SocketEmitService, 'emitCombatFinalResults' | 'emitCombatEnded' | 'emitLog'>>;
    let playerService: jest.Mocked<Pick<PlayerService, 'getSocketIdFromPlayerId'>>;
    let gameStoreService: jest.Mocked<Pick<GameStoreService, 'updateGame'>>;
    let winnerService: jest.Mocked<Pick<WinnerService, 'handleGameOver'>>;
    let eventEmitter: jest.Mocked<Pick<EventEmitter2, 'emitAsync'>>;

    const hostId = GameTestHelper.mockHostPlayer.id;
    const guestId = GameTestHelper.mockPlayer.id;

    const getContexts = (): Map<string, PostureSelectionContext> =>
        (service as unknown as { postureSelectionContexts: Map<string, PostureSelectionContext> }).postureSelectionContexts;

    beforeEach(async () => {
        socketEmitService = {
            emitCombatFinalResults: jest.fn(),
            emitCombatEnded: jest.fn(),
            emitLog: jest.fn(),
        } as unknown as typeof socketEmitService;

        playerService = {
            getSocketIdFromPlayerId: jest.fn().mockReturnValue('socket-a'),
        };

        gameStoreService = {
            updateGame: jest.fn().mockResolvedValue(undefined),
        };

        winnerService = {
            handleGameOver: jest.fn(),
        };

        eventEmitter = {
            emitAsync: jest.fn().mockResolvedValue(undefined),
        } as unknown as typeof eventEmitter;

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                GameCombatService,
                { provide: GameStoreService, useValue: gameStoreService },
                { provide: SocketEmitService, useValue: socketEmitService },
                { provide: EventEmitter2, useValue: eventEmitter },
                { provide: WinnerService, useValue: winnerService },
                { provide: PlayerService, useValue: playerService },
                { provide: GameCtfService, useValue: { dropFlag: jest.fn() } },
            ],
        }).compile();

        service = module.get(GameCombatService);
    });

    it('should not throw when choosePosture targets an unknown gameId (no seeded context)', () => {
        expect(() => service.choosePosture({ gameId: 'no-such-game', playerId: hostId, posture: CombatPosture.Offensive })).not.toThrow();
    });

    it('should call resolve when both players have chosen a posture', () => {
        const resolve = jest.fn();
        getContexts().set(GAME_ID, {
            playersInCombat: [hostId, guestId],
            attackerPosture: null,
            attackedPosture: null,
            resolve,
            round: 1,
        });

        service.choosePosture({ gameId: GAME_ID, playerId: hostId, posture: CombatPosture.Offensive });
        expect(resolve).not.toHaveBeenCalled();

        service.choosePosture({ gameId: GAME_ID, playerId: guestId, posture: CombatPosture.Defensive });
        expect(resolve).toHaveBeenCalled();
    });
});

describe('handleDisconnectMidFight', () => {
    let service: GameCombatService;
    let socketEmitService: jest.Mocked<Pick<SocketEmitService, 'emitCombatFinalResults' | 'emitCombatEnded' | 'emitLog'>>;
    let playerService: jest.Mocked<Pick<PlayerService, 'getSocketIdFromPlayerId'>>;
    let gameStoreService: jest.Mocked<Pick<GameStoreService, 'updateGame'>>;
    let winnerService: jest.Mocked<Pick<WinnerService, 'handleGameOver'>>;
    let eventEmitter: jest.Mocked<Pick<EventEmitter2, 'emitAsync'>>;

    const hostId = GameTestHelper.mockHostPlayer.id;
    const guestId = GameTestHelper.mockPlayer.id;

    const getContexts = (): Map<string, PostureSelectionContext> =>
        (service as unknown as { postureSelectionContexts: Map<string, PostureSelectionContext> }).postureSelectionContexts;

    beforeEach(async () => {
        socketEmitService = {
            emitCombatFinalResults: jest.fn(),
            emitCombatEnded: jest.fn(),
            emitLog: jest.fn(),
        } as unknown as typeof socketEmitService;

        playerService = {
            getSocketIdFromPlayerId: jest.fn().mockReturnValue('socket-a'),
        };

        gameStoreService = {
            updateGame: jest.fn().mockResolvedValue(undefined),
        };

        winnerService = {
            handleGameOver: jest.fn(),
        };

        eventEmitter = {
            emitAsync: jest.fn().mockResolvedValue(undefined),
        } as unknown as typeof eventEmitter;

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                GameCombatService,
                { provide: GameStoreService, useValue: gameStoreService },
                { provide: SocketEmitService, useValue: socketEmitService },
                { provide: EventEmitter2, useValue: eventEmitter },
                { provide: WinnerService, useValue: winnerService },
                { provide: PlayerService, useValue: playerService },
                { provide: GameCtfService, useValue: { dropFlag: jest.fn() } },
            ],
        }).compile();

        service = module.get(GameCombatService);
    });

    it('should set forfeit winner to the opponent and resolve the posture wait', () => {
        const resolve = jest.fn();
        getContexts().set(GAME_ID, {
            playersInCombat: [hostId, guestId],
            attackerPosture: null,
            attackedPosture: null,
            resolve,
            round: 1,
        });

        service.handleDisconnectMidFight({ gameId: GAME_ID, playerId: hostId });

        const ctx = getContexts().get(GAME_ID);
        expect(ctx?.forfeitWinnerId).toBe(guestId);
        expect(resolve).toHaveBeenCalled();
    });

    it('should ignore disconnect when the player is not part of the fight', () => {
        const resolve = jest.fn();
        getContexts().set(GAME_ID, {
            playersInCombat: [hostId, guestId],
            attackerPosture: null,
            attackedPosture: null,
            resolve,
            round: 1,
        });

        service.handleDisconnectMidFight({ gameId: GAME_ID, playerId: 'stranger-id' });

        expect(getContexts().get(GAME_ID)?.forfeitWinnerId).toBeUndefined();
        expect(resolve).not.toHaveBeenCalled();
    });
});

describe('handleForfeit', () => {
    let service: GameCombatService;
    let socketEmitService: jest.Mocked<Pick<SocketEmitService, 'emitCombatFinalResults' | 'emitCombatEnded' | 'emitLog'>>;
    let playerService: jest.Mocked<Pick<PlayerService, 'getSocketIdFromPlayerId'>>;
    let gameStoreService: jest.Mocked<Pick<GameStoreService, 'updateGame'>>;
    let winnerService: jest.Mocked<Pick<WinnerService, 'handleGameOver'>>;
    let eventEmitter: jest.Mocked<Pick<EventEmitter2, 'emitAsync'>>;

    const hostId = GameTestHelper.mockHostPlayer.id;
    const guestId = GameTestHelper.mockPlayer.id;

    const clonePlayer = (p: Player, state: Partial<Player['state']>): Player => ({
        ...p,
        state: { ...p.state, ...state },
    });

    const baseGame = (): Game => ({
        ...GameTestHelper.mockGameWithId(GAME_ID),
        gameMap: { ...GameMapTestHelper.mockGameMap, gameType: GameType.Classic },
        currentPlayerIndex: 0,
        turnOrder: [hostId, guestId],
        players: [
            clonePlayer(GameTestHelper.mockHostPlayer, { position: { x: 0, y: 0 }, remainingHealth: 5 }),
            clonePlayer(GameTestHelper.mockPlayer, { position: { x: 0, y: 1 }, remainingHealth: 5 }),
        ],
    });

    const fullGame = (): FullGame => ({
        ...baseGame(),
        previewImage: '',
        selectedAvatars: new Set(),
    });

    const getContexts = (): Map<string, PostureSelectionContext> =>
        (service as unknown as { postureSelectionContexts: Map<string, PostureSelectionContext> }).postureSelectionContexts;

    beforeEach(async () => {
        socketEmitService = {
            emitCombatFinalResults: jest.fn(),
            emitCombatEnded: jest.fn(),
            emitLog: jest.fn(),
        } as unknown as typeof socketEmitService;

        playerService = {
            getSocketIdFromPlayerId: jest.fn().mockReturnValue('socket-a'),
        };

        gameStoreService = {
            updateGame: jest.fn().mockResolvedValue(undefined),
        };

        winnerService = {
            handleGameOver: jest.fn(),
        };

        eventEmitter = {
            emitAsync: jest.fn().mockResolvedValue(undefined),
        } as unknown as typeof eventEmitter;

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                GameCombatService,
                { provide: GameStoreService, useValue: gameStoreService },
                { provide: SocketEmitService, useValue: socketEmitService },
                { provide: EventEmitter2, useValue: eventEmitter },
                { provide: WinnerService, useValue: winnerService },
                { provide: PlayerService, useValue: playerService },
                { provide: GameCtfService, useValue: { dropFlag: jest.fn() } },
            ],
        }).compile();

        service = module.get(GameCombatService);
    });

    it('should notify the winner, increment stats, and emit the adversary-left message', async () => {
        const game = fullGame();
        getContexts().set(GAME_ID, {
            playersInCombat: [hostId, guestId],
            attackerPosture: null,
            attackedPosture: null,
            resolve: null,
            round: 1,
            forfeitWinnerId: hostId,
        });

        await (service as unknown as { handleForfeit: (g: string, game: Game) => Promise<boolean> }).handleForfeit(GAME_ID, game);

        expect(socketEmitService.emitCombatEnded).toHaveBeenCalledWith(GAME_ID);
        expect(socketEmitService.emitCombatFinalResults).toHaveBeenCalledWith('socket-a', { message: COMBAT_ADVERSARY_LEFT_MESSAGE });
        const winner = game.players.find((p) => p.id === hostId);
        expect(winner?.state.numberOfBattlesWon).toBe(1);
        expect(gameStoreService.updateGame).toHaveBeenCalledWith(game);
    });

    it('should emit end-turn instead of resume when the forfeit winner is not the active player', async () => {
        const game = fullGame();
        game.currentPlayerIndex = 1;

        getContexts().set(GAME_ID, {
            playersInCombat: [hostId, guestId],
            attackerPosture: null,
            attackedPosture: null,
            resolve: null,
            round: 1,
            forfeitWinnerId: hostId,
        });

        await (service as unknown as { handleForfeit: (g: string, game: Game) => Promise<boolean> }).handleForfeit(GAME_ID, game);

        expect(eventEmitter.emitAsync).toHaveBeenCalledWith(DomainEvents.EndTurn, expect.objectContaining({ gameId: GAME_ID, playerId: hostId }));
    });

    it('should declare classic game over when forfeit pushes the winner to the victory threshold', async () => {
        const game = fullGame();
        const winner = game.players.find((p) => p.id === hostId);
        if (winner) {
            winner.state.numberOfBattlesWon = BATTLES_WON_VICTORY_THRESHOLD - 1;
        }

        getContexts().set(GAME_ID, {
            playersInCombat: [hostId, guestId],
            attackerPosture: null,
            attackedPosture: null,
            resolve: null,
            round: 1,
            forfeitWinnerId: hostId,
        });

        await (service as unknown as { handleForfeit: (g: string, game: Game) => Promise<boolean> }).handleForfeit(GAME_ID, game);

        expect(winnerService.handleGameOver).toHaveBeenCalled();
    });
});

describe('handleCombatOutcome', () => {
    let service: GameCombatService;
    let socketEmitService: jest.Mocked<Pick<SocketEmitService, 'emitCombatFinalResults' | 'emitCombatEnded' | 'emitLog' | 'emitMoves'>>;
    let playerService: jest.Mocked<Pick<PlayerService, 'getSocketIdFromPlayerId'>>;
    let gameStoreService: jest.Mocked<Pick<GameStoreService, 'updateGame'>>;
    let winnerService: jest.Mocked<Pick<WinnerService, 'handleGameOver'>>;
    let eventEmitter: jest.Mocked<Pick<EventEmitter2, 'emitAsync'>>;

    const hostId = GameTestHelper.mockHostPlayer.id;
    const guestId = GameTestHelper.mockPlayer.id;

    const freshStats = (): PlayerStats => ({
        numberOfTurns: 0,
        numberOfBattles: 0,
        numberOfBattlesWon: 0,
        numberOfBattlesLost: 0,
        totalHealthLost: 0,
        totalDamageDealt: 0,
        visitedTilesPercentage: 0,
    });

    const clonePlayer = (p: Player, state: Partial<Player['state']>): Player => ({
        ...p,
        state: { ...p.state, ...state },
        stats: freshStats(),
    });

    const baseGame = (): Game => ({
        ...GameTestHelper.mockGameWithId(GAME_ID),
        gameMap: { ...GameMapTestHelper.mockGameMap, gameType: GameType.Classic },
        currentPlayerIndex: 0,
        turnOrder: [hostId, guestId],
        players: [
            clonePlayer(GameTestHelper.mockHostPlayer, { position: { x: 0, y: 0 }, remainingHealth: 5 }),
            clonePlayer(GameTestHelper.mockPlayer, { position: { x: 0, y: 1 }, remainingHealth: 5 }),
        ],
    });

    const asFullGame = (game: Game): FullGame => ({
        ...game,
        previewImage: '',
        selectedAvatars: new Set(),
    });

    beforeEach(async () => {
        socketEmitService = {
            emitCombatFinalResults: jest.fn(),
            emitCombatEnded: jest.fn(),
            emitLog: jest.fn(),
            emitMoves: jest.fn(),
        } as unknown as typeof socketEmitService;

        playerService = {
            getSocketIdFromPlayerId: jest.fn().mockReturnValue('socket-a'),
        };

        gameStoreService = {
            updateGame: jest.fn().mockResolvedValue(undefined),
        };

        winnerService = {
            handleGameOver: jest.fn(),
        };

        eventEmitter = {
            emitAsync: jest.fn().mockResolvedValue(undefined),
        } as unknown as typeof eventEmitter;

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                GameCombatService,
                { provide: GameStoreService, useValue: gameStoreService },
                { provide: SocketEmitService, useValue: socketEmitService },
                { provide: EventEmitter2, useValue: eventEmitter },
                { provide: WinnerService, useValue: winnerService },
                { provide: PlayerService, useValue: playerService },
                { provide: GameCtfService, useValue: { dropFlag: jest.fn() } },
            ],
        }).compile();

        service = module.get(GameCombatService);
    });

    it('should send the tie message to both fighters when both reach 0 HP', async () => {
        const game = baseGame();
        const attacker = game.players[0];
        const targetPlayer = game.players[1];
        attacker.state.remainingHealth = 0;
        targetPlayer.state.remainingHealth = 0;

        playerService.getSocketIdFromPlayerId.mockImplementation((gid, pid) => `sock-${pid}`);

        await (service as unknown as { handleCombatOutcome: (a: Player, t: Player, g: Game) => Promise<void> }).handleCombatOutcome(
            attacker,
            targetPlayer,
            game,
        );

        expect(socketEmitService.emitCombatFinalResults).toHaveBeenCalledWith(`sock-${attacker.id}`, { message: COMBAT_TIE_MESSAGE });
        expect(socketEmitService.emitCombatFinalResults).toHaveBeenCalledWith(`sock-${targetPlayer.id}`, { message: COMBAT_TIE_MESSAGE });
    });

    it('should increment stats, notify both sockets, emit moves and ResumeTurn on attacker win', async () => {
        const game = asFullGame(baseGame());
        const attacker = game.players[0];
        const targetPlayer = game.players[1];
        attacker.state.remainingHealth = 3;
        targetPlayer.state.remainingHealth = 0;

        playerService.getSocketIdFromPlayerId.mockImplementation((gid, pid) => `sock-${pid}`);

        await (service as unknown as { handleCombatOutcome: (a: Player, t: Player, g: Game) => Promise<void> }).handleCombatOutcome(
            attacker,
            targetPlayer,
            game,
        );

        expect(attacker.state.numberOfBattlesWon).toBe(1);
        expect(targetPlayer.stats.numberOfBattlesLost).toBe(1);
        expect(gameStoreService.updateGame).toHaveBeenCalledWith(game);
        expect(socketEmitService.emitCombatFinalResults).toHaveBeenCalledWith(`sock-${attacker.id}`, { message: COMBAT_WIN_MESSAGE });
        expect(socketEmitService.emitCombatFinalResults).toHaveBeenCalledWith(`sock-${targetPlayer.id}`, {
            message: buildCombatLossMessage(attacker.name),
        });
        expect(socketEmitService.emitMoves).toHaveBeenCalled();
        expect(eventEmitter.emitAsync).toHaveBeenCalledWith(DomainEvents.ResumeTurn, expect.objectContaining({ gameId: GAME_ID }));
    });

    it('should notify sockets and emit EndTurn for the attacker who started combat on defender win', async () => {
        const game = asFullGame(baseGame());
        const attacker = game.players[0];
        const targetPlayer = game.players[1];
        attacker.state.remainingHealth = 0;
        targetPlayer.state.remainingHealth = 4;

        playerService.getSocketIdFromPlayerId.mockImplementation((gid, pid) => `sock-${pid}`);

        await (service as unknown as { handleCombatOutcome: (a: Player, t: Player, g: Game) => Promise<void> }).handleCombatOutcome(
            attacker,
            targetPlayer,
            game,
        );

        expect(targetPlayer.state.numberOfBattlesWon).toBe(1);
        expect(attacker.stats.numberOfBattlesLost).toBe(1);
        expect(socketEmitService.emitCombatFinalResults).toHaveBeenCalledWith(`sock-${targetPlayer.id}`, { message: COMBAT_WIN_MESSAGE });
        expect(socketEmitService.emitCombatFinalResults).toHaveBeenCalledWith(`sock-${attacker.id}`, {
            message: buildCombatLossMessage(targetPlayer.name),
        });
        expect(eventEmitter.emitAsync).toHaveBeenCalledWith(
            DomainEvents.EndTurn,
            expect.objectContaining({ gameId: GAME_ID, playerId: attacker.id }),
        );
        expect(eventEmitter.emitAsync).not.toHaveBeenCalledWith(DomainEvents.ResumeTurn, expect.anything());
    });

    it('should call handleGameOver when wins were at threshold minus one and the attacker wins again', async () => {
        const game = asFullGame(baseGame());
        const attacker = game.players[0];
        const targetPlayer = game.players[1];
        attacker.state.remainingHealth = 2;
        attacker.state.numberOfBattlesWon = BATTLES_WON_VICTORY_THRESHOLD - 1;
        targetPlayer.state.remainingHealth = 0;

        playerService.getSocketIdFromPlayerId.mockImplementation((gid, pid) => `sock-${pid}`);

        await (service as unknown as { handleCombatOutcome: (a: Player, t: Player, g: Game) => Promise<void> }).handleCombatOutcome(
            attacker,
            targetPlayer,
            game,
        );

        expect(winnerService.handleGameOver).toHaveBeenCalledWith(game, [attacker.id]);
    });
});
