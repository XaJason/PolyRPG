/**
 * TESTING STRATEGY (SPRINT 3 — virtual player ice movement)
 * This spec validates VirtualPlayerTurnService in isolation by mocking turn-plan helpers,
 * game retrieval, and action execution to deterministically drive movement snapshots.
 * Scope is limited to oscillation-stop behavior on ice and a non-regression path where
 * backtracking occurs but does not form a sustained two-tile oscillation pattern.
 */

import { DomainEvents } from '@app/enum/domain-events.enum';
import { VirtualActionType } from '@app/enum/virtual-action-type.enum';
import { VirtualObjectiveMode } from '@app/enum/virtual-objective-mode.enum';
import { GameTestHelper } from '@app/game.test-helper';
import { VirtualAction } from '@app/model/schema/virtual-player-action.interface';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { VirtualPlayerActionService } from '@app/services/game/virtual-player/virtual-player-action.service';
import { VirtualPlayerTurnService } from '@app/services/game/virtual-player/virtual-player-turn.service';
import { emitAsyncWithErrorHandling } from '@app/utils/event-emitter.utils';
import { shouldRebuildVirtualTurnPlan } from '@app/utils/game/virtual-player/virtual-player-turn-plan-validation.utils';
import {
    VirtualTurnPlan,
    buildVirtualTurnPlan,
    consumeVirtualTurnPlanCommand,
    peekVirtualTurnPlanCommand,
} from '@app/utils/game/virtual-player/virtual-player-turn-plan.utils';
import { Direction } from '@common/enum/direction.enum';
import { GameType } from '@common/enum/game-type.enum';
import { MapTerrainType } from '@common/enum/map-terrain-type.enum';
import { Coordinate } from '@common/interface/coordinate.interface';
import { Game } from '@common/interface/game.interface';
import { Player } from '@common/interface/player.interface';
import { Tile } from '@common/interface/tile.interface';
import { EventEmitter2 } from '@nestjs/event-emitter';

jest.mock('@app/utils/game/virtual-player/virtual-player-turn-plan.utils', () => ({
    buildVirtualTurnPlan: jest.fn(),
    consumeVirtualTurnPlanCommand: jest.fn(),
    peekVirtualTurnPlanCommand: jest.fn(),
}));

jest.mock('@app/utils/game/virtual-player/virtual-player-turn-plan-validation.utils', () => ({
    shouldRebuildVirtualTurnPlan: jest.fn(),
}));

jest.mock('@app/utils/event-emitter.utils', () => ({
    emitAsyncWithErrorHandling: jest.fn(),
}));

const GAME_ID = 'game-virtual-ice';
const VIRTUAL_PLAYER_ID = 'virtual-player-1';
const OSCILLATION_STOP_EXECUTION_COUNT = 5;
const BACKTRACK_EXECUTION_COUNT = 6;
const BACKTRACK_PEEK_CALL_COUNT = 7;

const POSITION_A: Coordinate = { x: 0, y: 0 };
const POSITION_B: Coordinate = { x: 0, y: 1 };
const POSITION_C: Coordinate = { x: 0, y: 2 };
const POSITION_D: Coordinate = { x: 1, y: 2 };
const POSITION_E: Coordinate = { x: 1, y: 1 };

const MOVE_COMMAND: VirtualAction = {
    type: VirtualActionType.Move,
    direction: Direction.Right,
};

describe('VirtualPlayerTurnService', () => {
    let service: VirtualPlayerTurnService;
    let eventEmitter: EventEmitter2;
    let gameStoreService: { getGame: jest.Mock };
    let virtualPlayerActionService: { execute: jest.Mock };

    const mockBuildVirtualTurnPlan = buildVirtualTurnPlan as jest.MockedFunction<typeof buildVirtualTurnPlan>;
    const mockPeekVirtualTurnPlanCommand = peekVirtualTurnPlanCommand as jest.MockedFunction<typeof peekVirtualTurnPlanCommand>;
    const mockConsumeVirtualTurnPlanCommand = consumeVirtualTurnPlanCommand as jest.MockedFunction<typeof consumeVirtualTurnPlanCommand>;
    const mockShouldRebuildVirtualTurnPlan = shouldRebuildVirtualTurnPlan as jest.MockedFunction<typeof shouldRebuildVirtualTurnPlan>;
    const mockEmitAsyncWithErrorHandling = emitAsyncWithErrorHandling as jest.MockedFunction<typeof emitAsyncWithErrorHandling>;

    beforeEach(() => {
        eventEmitter = {} as EventEmitter2;
        gameStoreService = {
            getGame: jest.fn(),
        };
        virtualPlayerActionService = {
            execute: jest.fn().mockResolvedValue(false),
        };

        service = new VirtualPlayerTurnService(
            eventEmitter,
            gameStoreService as unknown as GameStoreService,
            virtualPlayerActionService as unknown as VirtualPlayerActionService,
        );

        jest.spyOn(service as unknown as { waitFor: (delayMs: number, signal: AbortSignal) => Promise<void> }, 'waitFor').mockResolvedValue();

        mockBuildVirtualTurnPlan.mockReturnValue(createVirtualTurnPlan());
        mockShouldRebuildVirtualTurnPlan.mockReturnValue(false);
        mockConsumeVirtualTurnPlanCommand.mockImplementation(() => undefined);
    });

    afterEach(() => {
        jest.clearAllMocks();
    });

    it('should end turn on sustained A-B-A-B-A-B movement oscillation on ice', async () => {
        setGameSequence(gameStoreService.getGame, [POSITION_A, POSITION_B, POSITION_A, POSITION_B, POSITION_A, POSITION_B]);
        mockPeekVirtualTurnPlanCommand.mockReturnValue(MOVE_COMMAND);

        await service.executeVirtualTurn(GAME_ID, VIRTUAL_PLAYER_ID);

        expect(virtualPlayerActionService.execute).toHaveBeenCalledTimes(OSCILLATION_STOP_EXECUTION_COUNT);
        expect(mockEmitAsyncWithErrorHandling).toHaveBeenCalledTimes(1);
        expect(mockEmitAsyncWithErrorHandling).toHaveBeenCalledWith(
            eventEmitter,
            expect.anything(),
            DomainEvents.EndTurn,
            expect.objectContaining({
                gameId: GAME_ID,
                playerId: VIRTUAL_PLAYER_ID,
                socketId: '',
            }),
        );
    });

    it('should not end turn early for valid non-oscillating backtracking', async () => {
        setGameSequence(gameStoreService.getGame, [POSITION_A, POSITION_B, POSITION_C, POSITION_B, POSITION_D, POSITION_E, POSITION_E]);

        let peekCalls = 0;
        mockPeekVirtualTurnPlanCommand.mockImplementation(() => {
            peekCalls += 1;
            return peekCalls <= BACKTRACK_EXECUTION_COUNT ? MOVE_COMMAND : null;
        });

        await service.executeVirtualTurn(GAME_ID, VIRTUAL_PLAYER_ID);

        expect(virtualPlayerActionService.execute).toHaveBeenCalledTimes(BACKTRACK_EXECUTION_COUNT);
        expect(mockEmitAsyncWithErrorHandling).toHaveBeenCalledTimes(1);
        expect(mockPeekVirtualTurnPlanCommand).toHaveBeenCalledTimes(BACKTRACK_PEEK_CALL_COUNT);
    });
});

function setGameSequence(getGameMock: jest.Mock, positions: Coordinate[]): void {
    let index = 0;
    getGameMock.mockImplementation(async () => {
        const nextPosition = positions[Math.min(index, positions.length - 1)];
        index += 1;
        return createVirtualGame(nextPosition);
    });
}

function createVirtualTurnPlan(): VirtualTurnPlan {
    return {
        objective: {
            mode: VirtualObjectiveMode.EngageEnemy,
            target: { x: 0, y: 2 },
            shouldHoldPosition: false,
        },
        commands: [],
        nextCommandIndex: 0,
        expectedPosition: null,
    };
}

function createVirtualGame(position: Coordinate): Game {
    const virtualPlayer: Player = {
        ...GameTestHelper.mockPlayer,
        id: VIRTUAL_PLAYER_ID,
        isVirtual: true,
        state: {
            ...GameTestHelper.mockPlayer.state,
            position: { x: position.x, y: position.y },
            remainingMoves: 1,
            remainingActions: 1,
            hasLeftGame: false,
        },
    };

    return {
        ...GameTestHelper.mockGameWithId(GAME_ID),
        gameMap: {
            ...GameTestHelper.mockGame.gameMap,
            gameType: GameType.Classic,
            tiles: createIceTiles(),
        },
        players: [virtualPlayer],
        turnOrder: [VIRTUAL_PLAYER_ID],
        currentPlayerIndex: 0,
    };
}

function createIceTiles(): Tile[][] {
    return [
        [createTile(MapTerrainType.Ice), createTile(MapTerrainType.Ice), createTile(MapTerrainType.Ice)],
        [createTile(MapTerrainType.Ice), createTile(MapTerrainType.Ice), createTile(MapTerrainType.Ice)],
    ];
}

function createTile(terrainType: MapTerrainType): Tile {
    return {
        terrainType,
        object: undefined,
    };
}
