/* eslint-disable max-lines -- Exhaustive class unit testing */
/**
 * TESTING STRATEGY (SPRINT 3 - classic game mode, combat outcomes)
 * Target: `GameCombatOutcomeService` public methods `resolveForfeitOutcome` and `resolveCombatOutcome`.
 * Mocks: `GameStoreService.updateGame`, `SocketEmitService` (`emitCombatFinalResults` / `emitCombatEnded` / `emitMoves` / `emitLog`),
 * `PlayerService.getSocketIdFromPlayerId`, and `EventEmitter2.emitAsync` to isolate branch behavior and emitted side effects.
 * Out of scope: posture selection and combat loop orchestration from `GameCombatService`.
 *
 * HAPPY PATHS:
 * - Forfeit winner notification, stat updates, persistence, and turn progression.
 * - Attacker victory (resume + moves), defender victory (end turn), and tie notifications.
 *
 * EDGE CASES:
 * - Forfeit winner missing from game roster (guard return after combat-ended emission).
 * - Attacker victory when victory hook already ended the game (no resume/moves).
 *
 * Test descriptions were drafted with AI assistance.
 */

import { COMBAT_ADVERSARY_LEFT_MESSAGE, COMBAT_TIE_MESSAGE, COMBAT_WIN_MESSAGE, buildCombatLossMessage } from '@app/constants/game-combat.constants';
import { BATTLES_WON_VICTORY_THRESHOLD } from '@app/constants/game-logic.constants';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { GameTestHelper } from '@app/game.test-helper';
import { CombatOutcomeHooks, CombatVictoryHook } from '@app/game/interfaces/game-combat-outcome-hooks.interface';
import { GameCombatOutcomeService } from '@app/services/game/combat/game-combat-outcome.service';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import * as reachabilityUtils from '@app/utils/game/game-movement-reachability.utils';
import { GameType } from '@common/enum/game-type.enum';
import { GameMapTestHelper } from '@common/game-map.test-helper';
import { Game } from '@common/interface/game.interface';
import { Player, PlayerStats } from '@common/interface/player.interface';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Test, TestingModule } from '@nestjs/testing';

const GAME_ID = 'combat-outcome-spec-game';
const HOST_ID = GameTestHelper.mockHostPlayer.id;
const GUEST_ID = GameTestHelper.mockPlayer.id;
const HOST_SOCKET = 'socket-host';
const GUEST_SOCKET = 'socket-guest';
const MISSING_PLAYER_ID = 'missing-player-id';

describe('GameCombatOutcomeService', () => {
    let service: GameCombatOutcomeService;
    let gameStoreService: jest.Mocked<Pick<GameStoreService, 'updateGame'>>;
    let socketEmitService: jest.Mocked<Pick<SocketEmitService, 'emitCombatFinalResults' | 'emitCombatEnded' | 'emitMoves' | 'emitLog'>>;
    let playerService: jest.Mocked<Pick<PlayerService, 'getSocketIdFromPlayerId'>>;
    let eventEmitter: jest.Mocked<Pick<EventEmitter2, 'emitAsync'>>;

    const freshStats = (): PlayerStats => ({
        numberOfTurns: 0,
        numberOfBattles: 0,
        numberOfBattlesWon: 0,
        numberOfBattlesLost: 0,
        totalHealthLost: 0,
        totalDamageDealt: 0,
        visitedTilesPercentage: 0,
    });

    const clonePlayer = (player: Player, stateOverrides: Partial<Player['state']>): Player => ({
        ...player,
        state: { ...player.state, ...stateOverrides },
        stats: freshStats(),
    });

    const createGame = (): Game => ({
        ...GameTestHelper.mockGameWithId(GAME_ID),
        gameMap: { ...GameMapTestHelper.mockGameMap, gameType: GameType.Classic },
        currentPlayerIndex: 0,
        turnOrder: [HOST_ID, GUEST_ID],
        players: [
            clonePlayer(GameTestHelper.mockHostPlayer, { position: { x: 0, y: 0 }, remainingHealth: 5 }),
            clonePlayer(GameTestHelper.mockPlayer, { position: { x: 0, y: 1 }, remainingHealth: 5 }),
        ],
    });

    const createVictoryHook = (shouldDeclareVictory = false): CombatVictoryHook & { checkAndHandleVictory: jest.Mock } => ({
        checkAndHandleVictory: jest.fn().mockReturnValue(shouldDeclareVictory),
    });

    const createOutcomeHooks = (
        shouldDeclareVictory = false,
    ): CombatOutcomeHooks & {
        dropFlagIfNeeded: jest.Mock;
        checkAndHandleVictory: jest.Mock;
    } => ({
        dropFlagIfNeeded: jest.fn(),
        checkAndHandleVictory: jest.fn().mockReturnValue(shouldDeclareVictory),
    });

    beforeEach(async () => {
        gameStoreService = {
            updateGame: jest.fn().mockResolvedValue(undefined),
        };

        socketEmitService = {
            emitCombatFinalResults: jest.fn(),
            emitCombatEnded: jest.fn(),
            emitMoves: jest.fn(),
            emitLog: jest.fn(),
        } as unknown as typeof socketEmitService;

        playerService = {
            getSocketIdFromPlayerId: jest.fn().mockImplementation((gameId: string, playerId: string) => {
                if (gameId !== GAME_ID) return undefined;
                if (playerId === HOST_ID) return HOST_SOCKET;
                if (playerId === GUEST_ID) return GUEST_SOCKET;
                return undefined;
            }),
        };

        eventEmitter = {
            emitAsync: jest.fn().mockResolvedValue(undefined),
        } as unknown as typeof eventEmitter;

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                GameCombatOutcomeService,
                { provide: GameStoreService, useValue: gameStoreService },
                { provide: SocketEmitService, useValue: socketEmitService },
                { provide: PlayerService, useValue: playerService },
                { provide: EventEmitter2, useValue: eventEmitter },
            ],
        }).compile();

        service = module.get(GameCombatOutcomeService);
    });

    describe('resolveForfeitOutcome', () => {
        it('should notify winner, update stats, persist state, and resume turn when winner is active', async () => {
            const game = createGame();
            const hooks = createVictoryHook();

            await service.resolveForfeitOutcome({
                gameId: GAME_ID,
                game,
                forfeitWinnerId: HOST_ID,
                playersInCombat: [HOST_ID, GUEST_ID],
                hooks,
            });

            expect(socketEmitService.emitCombatEnded).toHaveBeenCalledWith(GAME_ID);
            expect(socketEmitService.emitCombatFinalResults).toHaveBeenCalledWith(HOST_SOCKET, { message: COMBAT_ADVERSARY_LEFT_MESSAGE });
            const winner = game.players.find((player) => player.id === HOST_ID);
            const loser = game.players.find((player) => player.id === GUEST_ID);
            expect(winner?.state.numberOfBattlesWon).toBe(1);
            expect(winner?.stats.numberOfBattlesWon).toBe(1);
            expect(loser?.stats.numberOfBattlesLost).toBe(1);
            expect(hooks.checkAndHandleVictory).toHaveBeenCalledWith(winner, game);
            expect(gameStoreService.updateGame).toHaveBeenCalledWith(game);
            expect(eventEmitter.emitAsync).toHaveBeenCalledWith(DomainEvents.ResumeTurn, expect.objectContaining({ gameId: GAME_ID }));
            expect(eventEmitter.emitAsync).not.toHaveBeenCalledWith(DomainEvents.EndTurn, expect.anything());
        });

        it('should emit EndTurn instead of ResumeTurn when forfeit winner is not the active player', async () => {
            const game = createGame();
            game.currentPlayerIndex = 1;
            const hooks = createVictoryHook();

            await service.resolveForfeitOutcome({
                gameId: GAME_ID,
                game,
                forfeitWinnerId: HOST_ID,
                playersInCombat: [HOST_ID, GUEST_ID],
                hooks,
            });

            expect(eventEmitter.emitAsync).toHaveBeenCalledWith(
                DomainEvents.EndTurn,
                expect.objectContaining({ gameId: GAME_ID, playerId: HOST_ID, socketId: HOST_SOCKET }),
            );
            expect(eventEmitter.emitAsync).not.toHaveBeenCalledWith(DomainEvents.ResumeTurn, expect.anything());
        });

        it('should still resolve forfeit stats when no opposing player remains in the fight', async () => {
            const game = createGame();
            const hooks = createVictoryHook();

            await service.resolveForfeitOutcome({
                gameId: GAME_ID,
                game,
                forfeitWinnerId: HOST_ID,
                playersInCombat: [HOST_ID],
                hooks,
            });

            expect(hooks.checkAndHandleVictory).toHaveBeenCalledWith(expect.objectContaining({ id: HOST_ID }), game);
            expect(socketEmitService.emitCombatFinalResults).toHaveBeenCalledWith(HOST_SOCKET, { message: COMBAT_ADVERSARY_LEFT_MESSAGE });
            expect(eventEmitter.emitAsync).toHaveBeenCalled();
        });

        it('should keep loser stats unchanged when forfeit loser id is missing from game players', async () => {
            const game = createGame();
            const hooks = createVictoryHook();
            const knownLoser = game.players.find((player) => player.id === GUEST_ID);

            await service.resolveForfeitOutcome({
                gameId: GAME_ID,
                game,
                forfeitWinnerId: HOST_ID,
                playersInCombat: [HOST_ID, 'ghost-player-id'],
                hooks,
            });

            expect(knownLoser?.stats.numberOfBattlesLost).toBe(0);
            expect(hooks.checkAndHandleVictory).toHaveBeenCalledWith(expect.objectContaining({ id: HOST_ID }), game);
        });

        it('should return after combat-ended emission when the forfeit winner does not exist in players', async () => {
            const game = createGame();
            const hooks = createVictoryHook();

            await service.resolveForfeitOutcome({
                gameId: GAME_ID,
                game,
                forfeitWinnerId: MISSING_PLAYER_ID,
                playersInCombat: [HOST_ID, GUEST_ID],
                hooks,
            });

            expect(socketEmitService.emitCombatEnded).toHaveBeenCalledWith(GAME_ID);
            expect(socketEmitService.emitCombatFinalResults).not.toHaveBeenCalled();
            expect(hooks.checkAndHandleVictory).not.toHaveBeenCalled();
            expect(gameStoreService.updateGame).not.toHaveBeenCalled();
            expect(eventEmitter.emitAsync).not.toHaveBeenCalled();
            expect(socketEmitService.emitLog).not.toHaveBeenCalled();
        });

        it('should emit a game-over log when forfeit pushes winner to the classic victory threshold', async () => {
            const game = createGame();
            const winner = game.players.find((player) => player.id === HOST_ID);
            if (winner) winner.state.numberOfBattlesWon = BATTLES_WON_VICTORY_THRESHOLD - 1;
            const hooks = createVictoryHook();

            await service.resolveForfeitOutcome({
                gameId: GAME_ID,
                game,
                forfeitWinnerId: HOST_ID,
                playersInCombat: [HOST_ID, GUEST_ID],
                hooks,
            });

            expect(socketEmitService.emitLog).toHaveBeenCalledWith(
                GAME_ID,
                expect.objectContaining({
                    log: expect.objectContaining({ text: expect.stringContaining('Fin de partie! Vainqueur:') }),
                }),
            );
        });

        it('should not emit a classic game-over log in CTF when forfeit pushes winner to the threshold', async () => {
            const game = createGame();
            game.gameMap = { ...game.gameMap, gameType: GameType.Ctf };
            const winner = game.players.find((player) => player.id === HOST_ID);
            if (winner) winner.state.numberOfBattlesWon = BATTLES_WON_VICTORY_THRESHOLD - 1;
            const hooks = createVictoryHook();

            await service.resolveForfeitOutcome({
                gameId: GAME_ID,
                game,
                forfeitWinnerId: HOST_ID,
                playersInCombat: [HOST_ID, GUEST_ID],
                hooks,
            });

            expect(socketEmitService.emitLog).not.toHaveBeenCalledWith(
                GAME_ID,
                expect.objectContaining({
                    log: expect.objectContaining({ text: expect.stringContaining('Fin de partie! Vainqueur:') }),
                }),
            );
        });
    });

    describe('resolveCombatOutcome', () => {
        it('should send tie messages to both fighters, drop both flags, and end attacker turn when both reach 0 HP', async () => {
            const game = createGame();
            const attacker = game.players[0];
            const targetPlayer = game.players[1];
            attacker.state.remainingHealth = 0;
            targetPlayer.state.remainingHealth = 0;
            const hooks = createOutcomeHooks();

            await service.resolveCombatOutcome({ attacker, targetPlayer, game, hooks });

            expect(hooks.dropFlagIfNeeded).toHaveBeenCalledTimes(2);
            expect(gameStoreService.updateGame).toHaveBeenCalledWith(game);
            expect(socketEmitService.emitCombatFinalResults).toHaveBeenCalledWith(HOST_SOCKET, { message: COMBAT_TIE_MESSAGE });
            expect(socketEmitService.emitCombatFinalResults).toHaveBeenCalledWith(GUEST_SOCKET, { message: COMBAT_TIE_MESSAGE });
            expect(eventEmitter.emitAsync).toHaveBeenCalledWith(
                DomainEvents.EndTurn,
                expect.objectContaining({ gameId: GAME_ID, playerId: attacker.id, socketId: HOST_SOCKET }),
            );
            expect(eventEmitter.emitAsync).not.toHaveBeenCalledWith(DomainEvents.ResumeTurn, expect.anything());
        });

        it('should update stats, notify sockets, emit moves, and resume turn on attacker victory', async () => {
            const game = createGame();
            const attacker = game.players[0];
            const targetPlayer = game.players[1];
            attacker.state.remainingHealth = 3;
            targetPlayer.state.remainingHealth = 0;
            const hooks = createOutcomeHooks();

            await service.resolveCombatOutcome({ attacker, targetPlayer, game, hooks });

            expect(attacker.state.numberOfBattlesWon).toBe(1);
            expect(attacker.stats.numberOfBattlesWon).toBe(1);
            expect(targetPlayer.stats.numberOfBattlesLost).toBe(1);
            expect(hooks.dropFlagIfNeeded).toHaveBeenCalledWith(targetPlayer, game, { x: 0, y: 1 });
            expect(gameStoreService.updateGame).toHaveBeenCalledWith(game);
            expect(socketEmitService.emitCombatFinalResults).toHaveBeenCalledWith(HOST_SOCKET, { message: COMBAT_WIN_MESSAGE });
            expect(socketEmitService.emitCombatFinalResults).toHaveBeenCalledWith(GUEST_SOCKET, {
                message: buildCombatLossMessage(attacker.name),
            });
            expect(socketEmitService.emitMoves).toHaveBeenCalledWith(HOST_SOCKET, expect.objectContaining({ moves: expect.any(Array) }));
            expect(eventEmitter.emitAsync).toHaveBeenCalledWith(DomainEvents.ResumeTurn, expect.objectContaining({ gameId: GAME_ID }));
        });

        it('should emit game-over logs when attacker victory reaches the classic threshold', async () => {
            const game = createGame();
            const attacker = game.players[0];
            const targetPlayer = game.players[1];
            attacker.state.remainingHealth = 3;
            targetPlayer.state.remainingHealth = 0;
            attacker.state.numberOfBattlesWon = BATTLES_WON_VICTORY_THRESHOLD - 1;
            const hooks = createOutcomeHooks();

            await service.resolveCombatOutcome({ attacker, targetPlayer, game, hooks });

            expect(socketEmitService.emitLog).toHaveBeenCalledWith(
                GAME_ID,
                expect.objectContaining({
                    log: expect.objectContaining({ text: expect.stringContaining('Fin de partie! Vainqueur:') }),
                }),
            );
        });

        it('should emit EndTurn instead of ResumeTurn on attacker victory when no movement or action is available', async () => {
            const game = createGame();
            const attacker = game.players[0];
            const targetPlayer = game.players[1];
            const reachableSpy = jest.spyOn(reachabilityUtils, 'computeReachableTiles').mockReturnValue([]);
            attacker.state.remainingHealth = 3;
            attacker.state.remainingActions = 0;
            targetPlayer.state.remainingHealth = 0;
            const hooks = createOutcomeHooks();

            await service.resolveCombatOutcome({ attacker, targetPlayer, game, hooks });

            expect(eventEmitter.emitAsync).toHaveBeenCalledWith(
                DomainEvents.EndTurn,
                expect.objectContaining({ gameId: GAME_ID, playerId: attacker.id, socketId: HOST_SOCKET }),
            );
            expect(eventEmitter.emitAsync).not.toHaveBeenCalledWith(DomainEvents.ResumeTurn, expect.anything());
            reachableSpy.mockRestore();
        });

        it('should update stats, notify sockets, and emit EndTurn for attacker on defender victory', async () => {
            const game = createGame();
            const attacker = game.players[0];
            const targetPlayer = game.players[1];
            attacker.state.remainingHealth = 0;
            targetPlayer.state.remainingHealth = 4;
            const hooks = createOutcomeHooks();

            await service.resolveCombatOutcome({ attacker, targetPlayer, game, hooks });

            expect(targetPlayer.state.numberOfBattlesWon).toBe(1);
            expect(targetPlayer.stats.numberOfBattlesWon).toBe(1);
            expect(attacker.stats.numberOfBattlesLost).toBe(1);
            expect(hooks.dropFlagIfNeeded).toHaveBeenCalledWith(attacker, game, { x: 0, y: 0 });
            expect(socketEmitService.emitCombatFinalResults).toHaveBeenCalledWith(GUEST_SOCKET, { message: COMBAT_WIN_MESSAGE });
            expect(socketEmitService.emitCombatFinalResults).toHaveBeenCalledWith(HOST_SOCKET, {
                message: buildCombatLossMessage(targetPlayer.name),
            });
            expect(eventEmitter.emitAsync).toHaveBeenCalledWith(
                DomainEvents.EndTurn,
                expect.objectContaining({ gameId: GAME_ID, playerId: attacker.id, socketId: HOST_SOCKET }),
            );
            expect(eventEmitter.emitAsync).not.toHaveBeenCalledWith(DomainEvents.ResumeTurn, expect.anything());
        });

        it('should skip EndTurn when defender victory already triggers the victory hook', async () => {
            const game = createGame();
            const attacker = game.players[0];
            const targetPlayer = game.players[1];
            attacker.state.remainingHealth = 0;
            targetPlayer.state.remainingHealth = 4;
            const hooks = createOutcomeHooks(true);

            await service.resolveCombatOutcome({ attacker, targetPlayer, game, hooks });

            expect(hooks.checkAndHandleVictory).toHaveBeenCalledWith(targetPlayer, game);
            expect(eventEmitter.emitAsync).not.toHaveBeenCalledWith(DomainEvents.EndTurn, expect.anything());
        });

        it('should emit game-over logs when defender victory reaches the classic threshold', async () => {
            const game = createGame();
            const attacker = game.players[0];
            const targetPlayer = game.players[1];
            attacker.state.remainingHealth = 0;
            targetPlayer.state.remainingHealth = 4;
            targetPlayer.state.numberOfBattlesWon = BATTLES_WON_VICTORY_THRESHOLD - 1;
            const hooks = createOutcomeHooks();

            await service.resolveCombatOutcome({ attacker, targetPlayer, game, hooks });

            expect(socketEmitService.emitLog).toHaveBeenCalledWith(
                GAME_ID,
                expect.objectContaining({
                    log: expect.objectContaining({ text: expect.stringContaining('Fin de partie! Vainqueur:') }),
                }),
            );
        });

        it('should emit combat results only once when the losing player has no socket id', async () => {
            const game = createGame();
            const attacker = game.players[0];
            const targetPlayer = game.players[1];
            attacker.state.remainingHealth = 3;
            targetPlayer.state.remainingHealth = 0;
            playerService.getSocketIdFromPlayerId.mockImplementation((gameId: string, playerId: string) => {
                if (gameId !== GAME_ID) return undefined;
                if (playerId === HOST_ID) return HOST_SOCKET;
                return undefined;
            });
            const hooks = createOutcomeHooks();

            await service.resolveCombatOutcome({ attacker, targetPlayer, game, hooks });

            expect(socketEmitService.emitCombatFinalResults).toHaveBeenCalledTimes(1);
            expect(socketEmitService.emitCombatFinalResults).toHaveBeenCalledWith(HOST_SOCKET, { message: COMBAT_WIN_MESSAGE });
        });

        it('should not emit moves when attacker socket is unavailable after victory', async () => {
            const game = createGame();
            const attacker = game.players[0];
            const targetPlayer = game.players[1];
            attacker.state.remainingHealth = 3;
            targetPlayer.state.remainingHealth = 0;
            playerService.getSocketIdFromPlayerId.mockImplementation((gameId: string, playerId: string) => {
                if (gameId !== GAME_ID) return undefined;
                if (playerId === attacker.id) return undefined;
                if (playerId === targetPlayer.id) return GUEST_SOCKET;
                return undefined;
            });
            const hooks = createOutcomeHooks();

            await service.resolveCombatOutcome({ attacker, targetPlayer, game, hooks });

            expect(socketEmitService.emitMoves).not.toHaveBeenCalled();
            expect(eventEmitter.emitAsync).toHaveBeenCalledWith(DomainEvents.ResumeTurn, expect.objectContaining({ gameId: GAME_ID }));
        });

        it('should emit EndTurn with an empty socket id when attacker socket lookup fails', async () => {
            const game = createGame();
            const attacker = game.players[0];
            const targetPlayer = game.players[1];
            attacker.state.remainingHealth = 0;
            targetPlayer.state.remainingHealth = 4;
            playerService.getSocketIdFromPlayerId.mockImplementation((gameId: string, playerId: string) => {
                if (gameId !== GAME_ID) return undefined;
                if (playerId === attacker.id) return undefined;
                if (playerId === targetPlayer.id) return GUEST_SOCKET;
                return undefined;
            });
            const hooks = createOutcomeHooks();

            await service.resolveCombatOutcome({ attacker, targetPlayer, game, hooks });

            expect(eventEmitter.emitAsync).toHaveBeenCalledWith(
                DomainEvents.EndTurn,
                expect.objectContaining({ gameId: GAME_ID, playerId: attacker.id, socketId: '' }),
            );
        });

        it('should skip winner-loser notifications when notification context is incomplete', async () => {
            const game = createGame();
            const winner = game.players[0];

            await (
                service as unknown as {
                    sendCombatResultNotification: (context: { game: Game; winner: Player }) => Promise<void>;
                }
            ).sendCombatResultNotification({ game, winner });

            expect(socketEmitService.emitCombatFinalResults).not.toHaveBeenCalled();
        });

        it('should skip move emission and turn resume when attacker victory already triggers game-over hook', async () => {
            const game = createGame();
            const attacker = game.players[0];
            const targetPlayer = game.players[1];
            attacker.state.remainingHealth = 3;
            targetPlayer.state.remainingHealth = 0;
            const hooks = createOutcomeHooks(true);

            await service.resolveCombatOutcome({ attacker, targetPlayer, game, hooks });

            expect(hooks.checkAndHandleVictory).toHaveBeenCalledWith(attacker, game);
            expect(socketEmitService.emitMoves).not.toHaveBeenCalled();
            expect(eventEmitter.emitAsync).not.toHaveBeenCalledWith(DomainEvents.ResumeTurn, expect.anything());
        });

        it('should only resume turn when neither fighter is defeated', async () => {
            const game = createGame();
            const attacker = game.players[0];
            const targetPlayer = game.players[1];
            attacker.state.remainingHealth = 4;
            targetPlayer.state.remainingHealth = 2;
            const hooks = createOutcomeHooks();

            await service.resolveCombatOutcome({ attacker, targetPlayer, game, hooks });

            expect(gameStoreService.updateGame).not.toHaveBeenCalled();
            expect(socketEmitService.emitCombatFinalResults).not.toHaveBeenCalled();
            expect(eventEmitter.emitAsync).toHaveBeenCalledWith(DomainEvents.ResumeTurn, expect.objectContaining({ gameId: GAME_ID }));
        });

        it('should emit EndTurn when combat continues but attacker has no movement or action left', async () => {
            const game = createGame();
            const attacker = game.players[0];
            const targetPlayer = game.players[1];
            const reachableSpy = jest.spyOn(reachabilityUtils, 'computeReachableTiles').mockReturnValue([]);
            attacker.state.remainingHealth = 4;
            attacker.state.remainingActions = 0;
            targetPlayer.state.remainingHealth = 2;
            const hooks = createOutcomeHooks();

            await service.resolveCombatOutcome({ attacker, targetPlayer, game, hooks });

            expect(eventEmitter.emitAsync).toHaveBeenCalledWith(
                DomainEvents.EndTurn,
                expect.objectContaining({ gameId: GAME_ID, playerId: attacker.id, socketId: HOST_SOCKET }),
            );
            expect(eventEmitter.emitAsync).not.toHaveBeenCalledWith(DomainEvents.ResumeTurn, expect.anything());
            reachableSpy.mockRestore();
        });

        it('should not emit a classic game-over log on attacker victory in CTF at threshold', async () => {
            const game = createGame();
            game.gameMap = { ...game.gameMap, gameType: GameType.Ctf };
            const attacker = game.players[0];
            const targetPlayer = game.players[1];
            attacker.state.remainingHealth = 3;
            targetPlayer.state.remainingHealth = 0;
            attacker.state.numberOfBattlesWon = BATTLES_WON_VICTORY_THRESHOLD - 1;
            const hooks = createOutcomeHooks();

            await service.resolveCombatOutcome({ attacker, targetPlayer, game, hooks });

            expect(socketEmitService.emitLog).not.toHaveBeenCalledWith(
                GAME_ID,
                expect.objectContaining({
                    log: expect.objectContaining({ text: expect.stringContaining('Fin de partie! Vainqueur:') }),
                }),
            );
        });
    });
});
