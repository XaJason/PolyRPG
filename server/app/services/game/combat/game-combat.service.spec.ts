/**
 * TESTING STRATEGY (SPRINT 3 - classic game mode, combat)
 * Target: `GameCombatService` event handlers `choosePosture` and `handleDisconnectMidFight`.
 * Mocks: constructor dependencies are isolated, including a mocked `GameCombatOutcomeService`, so this file only validates
 * posture-context orchestration and mid-fight disconnect handling without testing combat resolution internals.
 * Out of scope: forfeit/outcome resolution now lives in `GameCombatOutcomeService` unit tests.
 *
 * HAPPY PATHS:
 * - `choosePosture`: both postures recorded, then posture-round `resolve` is called.
 * - Mid-fight disconnect: `handleDisconnectMidFight` marks the opponent as winner and resolves the wait.
 *
 * EDGE CASES:
 * - Disconnect for a player not in `playersInCombat`: no forfeit (irrelevant event).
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
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Test, TestingModule } from '@nestjs/testing';

const GAME_ID = 'combat-spec-game';

describe('choosePosture', () => {
    let service: GameCombatService;
    let socketEmitService: jest.Mocked<Pick<SocketEmitService, 'emitCombatFinalResults' | 'emitCombatEnded' | 'emitLog'>>;
    let playerService: jest.Mocked<Pick<PlayerService, 'getSocketIdFromPlayerId'>>;
    let gameStoreService: jest.Mocked<Pick<GameStoreService, 'updateGame'>>;
    let winnerService: jest.Mocked<Pick<WinnerService, 'handleGameOver'>>;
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
