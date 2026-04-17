/* eslint-disable max-lines -- Exhaustive class unit testing */
/**
 * TESTING STRATEGY (SPRINT 3 - classic game mode, combat)
 * Target: `GameCombatService` event handler `choosePosture`.
 * Mocks: constructor dependencies are isolated, including a mocked `GameCombatOutcomeService`, so this file only validates
 * posture-context orchestration without testing combat resolution internals.
 * Out of scope: forfeit/outcome resolution now lives in `GameCombatOutcomeService` unit tests.
 *
 * HAPPY PATHS:
 * - `choosePosture`: both postures recorded, then posture-round `resolve` is called.
 *
 * EDGE CASES:
 * - `choosePosture` with no `postureSelectionContexts` entry: no-op (unknown game / desync).
 *
 * Test descriptions were drafted with AI assistance.
 */

import { GameTestHelper } from '@app/game.test-helper';
import { PostureSelectionContext } from '@app/game/interfaces/posture-selection-context.interface';
import { GameCombatOutcomeService } from '@app/services/game/combat/game-combat-outcome.service';
import { GameCombatService } from '@app/services/game/combat/game-combat.service';
import { GameCtfService } from '@app/services/game/ctf/game-ctf.service';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { WinnerService } from '@app/services/game/winner/winner.service';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { CombatPosture } from '@common/enum/combat-posture.enum';
import { Direction } from '@common/enum/direction.enum';
import { GameType } from '@common/enum/game-type.enum';
import { MILLISECONDS_PER_SECOND, POSTURE_SELECTION_TIMEOUT_DELAY } from '@common/common.constants';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Test, TestingModule } from '@nestjs/testing';
import * as combatInfoUtils from '@app/utils/game/game-combat-info.utils';
import * as combatTargetingUtils from '@app/utils/game/game-combat-targeting.utils';
import * as virtualPostureUtils from '@app/utils/game/game-combat-virtual-posture.utils';
import * as randomUtils from '@app/utils/random.utils';
import { BATTLES_WON_VICTORY_THRESHOLD } from '@app/constants/game-logic.constants';

const GAME_ID = 'combat-spec-game';
const COUNTDOWN_TICK_INTERVAL_MS = 1000;

describe('choosePosture', () => {
    let service: GameCombatService;
    let socketEmitService: jest.Mocked<
        Pick<
            SocketEmitService,
            | 'emitCombatFinalResults'
            | 'emitCombatEnded'
            | 'emitLog'
            | 'emitCombatInitialized'
            | 'emitCombatInfo'
            | 'emitPlayerAttacked'
            | 'emitCombatNextRound'
            | 'emitCombatCountdownInfo'
        >
    >;
    let playerService: jest.Mocked<Pick<PlayerService, 'getSocketIdFromPlayerId'>>;
    let gameStoreService: jest.Mocked<Pick<GameStoreService, 'updateGame' | 'getFullGame' | 'getGame'>>;
    let winnerService: jest.Mocked<Pick<WinnerService, 'handleGameOver'>>;
    let gameCtfService: jest.Mocked<Pick<GameCtfService, 'dropFlag'>>;
    let gameCombatOutcomeService: jest.Mocked<Pick<GameCombatOutcomeService, 'resolveForfeitOutcome' | 'resolveCombatOutcome'>>;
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
            emitCombatInitialized: jest.fn(),
            emitCombatInfo: jest.fn(),
            emitPlayerAttacked: jest.fn(),
            emitCombatNextRound: jest.fn(),
            emitCombatCountdownInfo: jest.fn(),
        } as unknown as typeof socketEmitService;

        playerService = {
            getSocketIdFromPlayerId: jest.fn().mockReturnValue('socket-a'),
        };

        gameStoreService = {
            updateGame: jest.fn().mockResolvedValue(undefined),
            getFullGame: jest.fn(),
            getGame: jest.fn(),
        };

        winnerService = {
            handleGameOver: jest.fn(),
        };

        gameCtfService = {
            dropFlag: jest.fn(),
        };

        gameCombatOutcomeService = {
            resolveForfeitOutcome: jest.fn().mockResolvedValue(undefined),
            resolveCombatOutcome: jest.fn().mockResolvedValue(undefined),
        };

        eventEmitter = {
            emitAsync: jest.fn().mockResolvedValue(undefined),
        } as unknown as typeof eventEmitter;

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                GameCombatService,
                { provide: GameCombatOutcomeService, useValue: gameCombatOutcomeService },
                { provide: GameStoreService, useValue: gameStoreService },
                { provide: SocketEmitService, useValue: socketEmitService },
                { provide: EventEmitter2, useValue: eventEmitter },
                { provide: WinnerService, useValue: winnerService },
                { provide: PlayerService, useValue: playerService },
                { provide: GameCtfService, useValue: gameCtfService },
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

    it('should return immediately when the attacker cannot attack', async () => {
        const cannotAttackSpy = jest.spyOn(combatTargetingUtils, 'cannotAttack').mockReturnValue(true);
        const game = GameTestHelper.mockGameWithId(GAME_ID);
        game.players = [GameTestHelper.mockHostPlayer, GameTestHelper.mockPlayer];
        game.currentPlayerIndex = 0;
        game.turnOrder = [hostId, guestId];
        gameStoreService.getFullGame.mockResolvedValue(game as never);

        await service.playerAttack({ gameId: GAME_ID, playerId: hostId, direction: Direction.Up } as never);

        expect(gameStoreService.getFullGame).toHaveBeenCalledWith(GAME_ID);
        expect(gameCombatOutcomeService.resolveCombatOutcome).not.toHaveBeenCalled();
        cannotAttackSpy.mockRestore();
    });

    it('should return immediately when target player cannot be resolved', async () => {
        const cannotAttackSpy = jest.spyOn(combatTargetingUtils, 'cannotAttack').mockReturnValue(false);
        const resolveTargetSpy = jest.spyOn(combatTargetingUtils, 'resolveTargetPlayer').mockReturnValue(null);
        const game = GameTestHelper.mockGameWithId(GAME_ID);
        game.players = [GameTestHelper.mockHostPlayer, GameTestHelper.mockPlayer];
        game.currentPlayerIndex = 0;
        game.turnOrder = [hostId, guestId];
        gameStoreService.getFullGame.mockResolvedValue(game as never);

        await service.playerAttack({ gameId: GAME_ID, playerId: hostId, direction: Direction.Up } as never);

        expect(resolveTargetSpy).toHaveBeenCalled();
        expect(socketEmitService.emitCombatInitialized).not.toHaveBeenCalled();
        expect(gameCombatOutcomeService.resolveCombatOutcome).not.toHaveBeenCalled();

        cannotAttackSpy.mockRestore();
        resolveTargetSpy.mockRestore();
    });

    it('should continue combat flow when no forfeit winner is set in context', async () => {
        const game = GameTestHelper.mockGameWithId(GAME_ID);
        getContexts().set(GAME_ID, {
            playersInCombat: [hostId, guestId],
            attackerPosture: null,
            attackedPosture: null,
            resolve: null,
            round: 1,
        });

        const result = await (
            service as unknown as {
                handleForfeit: (gameId: string, contextGame: ReturnType<typeof GameTestHelper.mockGameWithId>) => Promise<boolean>;
            }
        ).handleForfeit(GAME_ID, game);

        expect(result).toBe(false);
        expect(gameCombatOutcomeService.resolveForfeitOutcome).not.toHaveBeenCalled();
    });

    it('should resolve forfeit using the combat victory hook when forfeit winner exists', async () => {
        const game = GameTestHelper.mockGameWithId(GAME_ID);
        const victorySpy = jest.spyOn(
            service as unknown as { checkAndHandleVictory: (player: typeof GameTestHelper.mockHostPlayer, combatGame: typeof game) => boolean },
            'checkAndHandleVictory',
        );
        getContexts().set(GAME_ID, {
            playersInCombat: [hostId, guestId],
            attackerPosture: null,
            attackedPosture: null,
            resolve: null,
            forfeitWinnerId: hostId,
            round: 1,
        });

        const result = await (
            service as unknown as {
                handleForfeit: (gameId: string, contextGame: ReturnType<typeof GameTestHelper.mockGameWithId>) => Promise<boolean>;
            }
        ).handleForfeit(GAME_ID, game);

        const resolveForfeitArgument = gameCombatOutcomeService.resolveForfeitOutcome.mock.calls[0][0];
        resolveForfeitArgument.hooks.checkAndHandleVictory(GameTestHelper.mockHostPlayer, game);

        expect(result).toBe(true);
        expect(gameCombatOutcomeService.resolveForfeitOutcome).toHaveBeenCalledWith(
            expect.objectContaining({
                gameId: GAME_ID,
                forfeitWinnerId: hostId,
            }),
        );
        expect(victorySpy).toHaveBeenCalled();

        victorySpy.mockRestore();
    });

    it('should resolve posture wait immediately when no combat context exists', async () => {
        await expect(
            (service as unknown as { waitForPosturesOrTimeout: (gameId: string) => Promise<void> }).waitForPosturesOrTimeout('unknown-game'),
        ).resolves.toBeUndefined();
    });

    it('should emit countdown only to players that have a socket id', () => {
        jest.useFakeTimers();
        const context: PostureSelectionContext = {
            playersInCombat: [hostId, guestId],
            attackerPosture: null,
            attackedPosture: null,
            resolve: jest.fn(),
            round: 1,
        };
        playerService.getSocketIdFromPlayerId.mockImplementation((_, playerId) => (playerId === hostId ? 'socket-a' : undefined));

        const interval = (
            service as unknown as {
                startCombatCountdown: (gameId: string, currentContext: PostureSelectionContext) => ReturnType<typeof setInterval>;
            }
        ).startCombatCountdown(GAME_ID, context);

        jest.advanceTimersByTime(COUNTDOWN_TICK_INTERVAL_MS);
        clearInterval(interval);
        jest.useRealTimers();

        expect(socketEmitService.emitCombatCountdownInfo).toHaveBeenCalledWith(
            ['socket-a'],
            expect.objectContaining({ countdown: expect.any(Number) }),
        );
    });

    it('should resolve combat round automatically when countdown reaches timeout', () => {
        jest.useFakeTimers();
        const context: PostureSelectionContext = {
            playersInCombat: [hostId, guestId],
            attackerPosture: null,
            attackedPosture: null,
            resolve: jest.fn(),
            round: 1,
        };

        const interval = (
            service as unknown as {
                startCombatCountdown: (gameId: string, currentContext: PostureSelectionContext) => ReturnType<typeof setInterval>;
            }
        ).startCombatCountdown(GAME_ID, context);

        jest.advanceTimersByTime((POSTURE_SELECTION_TIMEOUT_DELAY + 1) * MILLISECONDS_PER_SECOND);
        clearInterval(interval);
        jest.useRealTimers();

        expect(context.resolve).toHaveBeenCalled();
    });

    it('should skip virtual delay when combat is not fully virtual', async () => {
        const randomSpy = jest.spyOn(randomUtils, 'getRandomIntegerInclusive');
        const context: PostureSelectionContext = {
            playersInCombat: [hostId, guestId],
            attackerPosture: null,
            attackedPosture: null,
            resolve: null,
            round: 1,
        };
        const game = GameTestHelper.mockGameWithId(GAME_ID);
        game.players = [
            { ...GameTestHelper.mockHostPlayer, isVirtual: true },
            { ...GameTestHelper.mockPlayer, isVirtual: false },
        ];

        await (
            service as unknown as {
                applyVirtualCombatDelayIfNeeded: (currentContext: PostureSelectionContext, currentGame: typeof game) => Promise<void>;
            }
        ).applyVirtualCombatDelayIfNeeded(context, game);

        expect(randomSpy).not.toHaveBeenCalled();

        randomSpy.mockRestore();
    });

    it('should stop virtual posture resolution when context is no longer active after delay', async () => {
        jest.useFakeTimers();
        const context: PostureSelectionContext = {
            playersInCombat: [hostId, guestId],
            attackerPosture: null,
            attackedPosture: null,
            resolve: null,
            round: 1,
        };
        const game = GameTestHelper.mockGameWithId(GAME_ID);
        game.players = [
            { ...GameTestHelper.mockHostPlayer, isVirtual: true },
            { ...GameTestHelper.mockPlayer, isVirtual: true },
        ];
        getContexts().set(GAME_ID, context);

        const randomSpy = jest.spyOn(randomUtils, 'getRandomIntegerInclusive').mockReturnValue(1);
        const applyVirtualPosturesSpy = jest.spyOn(virtualPostureUtils, 'applyVirtualPostures');

        const preparationPromise = (
            service as unknown as {
                prepareVirtualPostureResolution: (gameId: string, currentContext: PostureSelectionContext, currentGame: typeof game) => Promise<void>;
            }
        ).prepareVirtualPostureResolution(GAME_ID, context, game);

        getContexts().delete(GAME_ID);
        jest.advanceTimersByTime(1);
        await preparationPromise;
        jest.useRealTimers();

        expect(randomSpy).toHaveBeenCalled();
        expect(applyVirtualPosturesSpy).not.toHaveBeenCalled();

        randomSpy.mockRestore();
        applyVirtualPosturesSpy.mockRestore();
    });

    it('should log a warning when virtual posture preparation fails', async () => {
        const context: PostureSelectionContext = {
            playersInCombat: [hostId, guestId],
            attackerPosture: null,
            attackedPosture: null,
            resolve: null,
            round: 1,
        };
        const warnSpy = jest.spyOn((service as unknown as { logger: { warn: (message: string) => void } }).logger, 'warn').mockImplementation(() => {
            return;
        });
        gameStoreService.getGame.mockRejectedValue(new Error('boom'));

        (
            service as unknown as { scheduleVirtualPostureResolution: (gameId: string, currentContext: PostureSelectionContext) => void }
        ).scheduleVirtualPostureResolution(GAME_ID, context);
        await new Promise((resolve) => setImmediate(resolve));

        expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('Impossible de préparer le tour de combat'));
        warnSpy.mockRestore();
    });

    it('should not drop flag when player does not carry it', () => {
        const game = GameTestHelper.mockGameWithId(GAME_ID);
        const player = {
            ...GameTestHelper.mockHostPlayer,
            state: {
                ...GameTestHelper.mockHostPlayer.state,
                hasFlag: false,
                position: { x: 1, y: 1 },
            },
        };

        (service as unknown as { dropFlagIfNeeded: (currentPlayer: typeof player, currentGame: typeof game) => void }).dropFlagIfNeeded(player, game);

        expect(gameCtfService.dropFlag).not.toHaveBeenCalled();
    });

    it('should drop flag using player position when drop origin is not provided', () => {
        const game = GameTestHelper.mockGameWithId(GAME_ID);
        const player = {
            ...GameTestHelper.mockHostPlayer,
            state: {
                ...GameTestHelper.mockHostPlayer.state,
                hasFlag: true,
                position: { x: 2, y: 3 },
            },
        };

        (service as unknown as { dropFlagIfNeeded: (currentPlayer: typeof player, currentGame: typeof game) => void }).dropFlagIfNeeded(player, game);

        expect(gameCtfService.dropFlag).toHaveBeenCalledWith(game, { x: 2, y: 3 }, player.name, {
            cause: 'combat',
            excludeDroppedPlayerFromOccupancy: false,
        });
    });

    it('should expose dropFlag helper through combat outcome hooks', () => {
        const game = GameTestHelper.mockGameWithId(GAME_ID);
        const player = {
            ...GameTestHelper.mockHostPlayer,
            state: {
                ...GameTestHelper.mockHostPlayer.state,
                hasFlag: true,
                position: { x: 4, y: 1 },
            },
        };
        const hooks = (
            service as unknown as { combatOutcomeHooks: { dropFlagIfNeeded: (combatPlayer: typeof player, combatGame: typeof game) => void } }
        ).combatOutcomeHooks;

        hooks.dropFlagIfNeeded(player, game);

        expect(gameCtfService.dropFlag).toHaveBeenCalledWith(game, { x: 4, y: 1 }, player.name, {
            cause: 'combat',
            excludeDroppedPlayerFromOccupancy: false,
        });
    });

    it('should expose victory helper through combat outcome hooks', () => {
        const game = GameTestHelper.mockGameWithId(GAME_ID);
        game.gameMap = { ...game.gameMap, gameType: GameType.Classic };
        const player = {
            ...GameTestHelper.mockHostPlayer,
            state: {
                ...GameTestHelper.mockHostPlayer.state,
                numberOfBattlesWon: 0,
            },
        };
        const hooks = (
            service as unknown as { combatOutcomeHooks: { checkAndHandleVictory: (combatPlayer: typeof player, combatGame: typeof game) => boolean } }
        ).combatOutcomeHooks;

        const didWin = hooks.checkAndHandleVictory(player, game);

        expect(didWin).toBe(false);
        expect(winnerService.handleGameOver).not.toHaveBeenCalled();
    });

    it('should declare classic victory when battle threshold is reached', () => {
        const game = GameTestHelper.mockGameWithId(GAME_ID);
        game.gameMap = { ...game.gameMap, gameType: GameType.Classic };
        const player = {
            ...GameTestHelper.mockHostPlayer,
            state: {
                ...GameTestHelper.mockHostPlayer.state,
                numberOfBattlesWon: BATTLES_WON_VICTORY_THRESHOLD,
            },
        };

        const didWin = (
            service as unknown as { checkAndHandleVictory: (currentPlayer: typeof player, currentGame: typeof game) => boolean }
        ).checkAndHandleVictory(player, game);

        expect(didWin).toBe(true);
        expect(winnerService.handleGameOver).toHaveBeenCalledWith(game, [player.id]);
    });

    it('should not declare victory outside classic mode or below threshold', () => {
        const game = GameTestHelper.mockGameWithId(GAME_ID);
        game.gameMap = { ...game.gameMap, gameType: GameType.Ctf };
        const player = {
            ...GameTestHelper.mockHostPlayer,
            state: {
                ...GameTestHelper.mockHostPlayer.state,
                numberOfBattlesWon: 1,
            },
        };

        const didWin = (
            service as unknown as { checkAndHandleVictory: (currentPlayer: typeof player, currentGame: typeof game) => boolean }
        ).checkAndHandleVictory(player, game);

        expect(didWin).toBe(false);
        expect(winnerService.handleGameOver).not.toHaveBeenCalled();
    });

    it('should resolve a combat round and emit the combat lifecycle events', async () => {
        const game = GameTestHelper.mockGameWithId(GAME_ID);
        const attacker = {
            ...GameTestHelper.mockHostPlayer,
            state: { ...GameTestHelper.mockHostPlayer.state, position: { x: 0, y: 0 }, remainingActions: 1, remainingHealth: 10 },
        };
        const targetPlayer = {
            ...GameTestHelper.mockPlayer,
            state: { ...GameTestHelper.mockPlayer.state, position: { x: 0, y: 1 }, remainingHealth: 10 },
        };
        game.players = [attacker, targetPlayer];
        game.currentPlayerIndex = 0;
        game.turnOrder = [attacker.id, targetPlayer.id];
        game.gameMap = {
            ...game.gameMap,
            tiles: [[{ terrainType: 'ground' } as never, { terrainType: 'ground' } as never]],
        };

        gameStoreService.getFullGame.mockResolvedValue(game as never);
        gameStoreService.getGame.mockResolvedValue(game as never);
        gameCombatOutcomeService.resolveCombatOutcome.mockResolvedValue(undefined);
        const applyCombatRoundResultsSpy = jest.spyOn(combatInfoUtils, 'applyCombatRoundResults').mockImplementation((roundAttacker, roundTarget) => {
            roundAttacker.state.remainingHealth = 0;
            roundTarget.state.remainingHealth = 0;
        });
        const getCombatInfoSpy = jest.spyOn(combatInfoUtils, 'getCombatInfo').mockReturnValue([
            {
                player: attacker,
                round: 1,
                attackDieValue: 3,
                defenseDieValue: 2,
                attackPostureBonus: 0,
                defensePostureBonus: 0,
                iceMalus: 0,
                damageDealt: 1,
            },
            {
                player: targetPlayer,
                round: 1,
                attackDieValue: 2,
                defenseDieValue: 3,
                attackPostureBonus: 0,
                defensePostureBonus: 0,
                iceMalus: 0,
                damageDealt: 1,
            },
        ]);

        const attackPromise = service.playerAttack({ gameId: GAME_ID, playerId: attacker.id, direction: Direction.Right } as never);
        await new Promise((resolve) => setImmediate(resolve));

        service.choosePosture({ gameId: GAME_ID, playerId: attacker.id, posture: CombatPosture.Offensive });
        service.choosePosture({ gameId: GAME_ID, playerId: targetPlayer.id, posture: CombatPosture.Defensive });

        await attackPromise;

        expect(socketEmitService.emitCombatInitialized).toHaveBeenCalledWith(GAME_ID, {
            playersInCombat: [attacker, targetPlayer],
        });
        expect(socketEmitService.emitCombatInfo).toHaveBeenCalledWith(
            GAME_ID,
            expect.objectContaining({
                players: [attacker, targetPlayer],
            }),
        );
        expect(socketEmitService.emitCombatEnded).toHaveBeenCalledWith(GAME_ID);
        expect(socketEmitService.emitPlayerAttacked).toHaveBeenCalledWith(GAME_ID, { players: [attacker, targetPlayer] });

        applyCombatRoundResultsSpy.mockRestore();
        getCombatInfoSpy.mockRestore();
    });
});
