/**
 * TEST STRATEGY
 * Verifies that GameController correctly delegates to GameStoreService
 * without introducing logic of its own. GameStoreService is fully stubbed
 * via Sinon to isolate the controller layer. Each test asserts both the
 * return value forwarding and the exact arguments passed to the stub.
 *
 * EDGE CASES:
 * - getAllGames: empty array response — ensures the controller does not
 *   substitute a fallback value when the service returns no games.
 *
 * AI USAGE DECLARATION:
 * - Header comments
 */
import { GameController } from '@app/controllers/game/game.controller';
import { GameTestHelper } from '@app/game.test-helper';
import { GameInfoDto } from '@app/model/dto/game/game-info.dto';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { TurnLifecycleService } from '@app/services/turn/turn-life-cycle/turn-life-cycle.service';
import { VirtualPlayerType } from '@common/enum/virtual-player-type.enum';
import { CacheModule } from '@nestjs/cache-manager';
import { Test, TestingModule } from '@nestjs/testing';
import { createStubInstance, SinonStubbedInstance } from 'sinon';

describe('GameController', () => {
    let controller: GameController;
    let gameStoreService: SinonStubbedInstance<GameStoreService>;
    let turnLifecycleService: SinonStubbedInstance<TurnLifecycleService>;

    beforeEach(async () => {
        gameStoreService = createStubInstance(GameStoreService);
        turnLifecycleService = createStubInstance(TurnLifecycleService);
        const module: TestingModule = await Test.createTestingModule({
            imports: [CacheModule.register()],
            controllers: [GameController],
            providers: [
                {
                    provide: GameStoreService,
                    useValue: gameStoreService,
                },
                {
                    provide: TurnLifecycleService,
                    useValue: turnLifecycleService,
                },
            ],
        }).compile();

        controller = module.get<GameController>(GameController);
    });

    it('should be defined', () => {
        expect(controller).toBeDefined();
    });

    describe('createGame', () => {
        it('should create a new game', async () => {
            const mockResponse = {
                gameId: 'id',
                player: { ...GameTestHelper.mockPlayer, isHost: true },
            };
            gameStoreService.createGame.resolves(mockResponse);
            const result = await controller.createGame({ playerInfo: GameTestHelper.mockPlayerInfo, gameMapId: 'game-map-id' });
            expect(result).toBe(mockResponse);
            expect(gameStoreService.createGame.calledOnceWithExactly(GameTestHelper.mockPlayerInfo, 'game-map-id')).toBe(true);
        });
    });

    describe('getAllGames', () => {
        it('should return all games', async () => {
            const games = [GameTestHelper.mockGameInfo] as GameInfoDto[];
            gameStoreService.getAllGames.resolves(games);
            const result = await controller.getAllGames();
            expect(result).toBe(games);
            expect(gameStoreService.getAllGames.calledOnce).toBe(true);
        });

        it('should return empty array if no games found', async () => {
            gameStoreService.getAllGames.resolves([]);
            const result = await controller.getAllGames();
            expect(result).toEqual([]);
            expect(gameStoreService.getAllGames.calledOnce).toBe(true);
        });
    });

    describe('getGameById', () => {
        it('should return game info by id', async () => {
            const gameInfo = GameTestHelper.mockGameInfo as GameInfoDto;
            gameStoreService.getGameInfo.resolves(gameInfo);
            const result = await controller.getGameById('game-id');
            expect(result).toBe(gameInfo);
            expect(gameStoreService.getGameInfo.calledOnceWithExactly('game-id')).toBe(true);
        });
    });

    describe('getGamePreviewImage', () => {
        it('should return game preview image by id', async () => {
            const previewImage = 'preview-image';
            gameStoreService.getGamePreviewImage.resolves(previewImage);
            const result = await controller.getGamePreviewImage('game-id');
            expect(result).toBe(previewImage);
            expect(gameStoreService.getGamePreviewImage.calledOnceWithExactly('game-id')).toBe(true);
        });
    });

    describe('deleteGame', () => {
        it('should delete game by id', async () => {
            gameStoreService.deleteGame.resolves();
            await controller.deleteGame('game-id');
            expect(turnLifecycleService.cleanup.calledOnceWithExactly('game-id')).toBe(true);
            expect(gameStoreService.deleteGame.calledOnceWithExactly('game-id')).toBe(true);
        });
    });

    describe('updateGame', () => {
        it('should update game by id', async () => {
            gameStoreService.updateGame.resolves();
            await controller.updateGame('game-id', { isStarted: true });
            expect(gameStoreService.updateGame.calledOnceWithExactly({ id: 'game-id', isStarted: true })).toBe(true);
        });
    });

    describe('addPlayerToGame', () => {
        it('should add player to game', async () => {
            gameStoreService.addPlayerToGame.resolves();
            await controller.addPlayerToGame('game-id', GameTestHelper.mockPlayerInfo);
            expect(gameStoreService.addPlayerToGame.calledOnceWithExactly(GameTestHelper.mockPlayerInfo, 'game-id')).toBe(true);
        });
    });

    describe('addVirtualPlayerToGame', () => {
        it('should add a virtual player using virtualPlayerType', async () => {
            const payload = { virtualPlayerType: VirtualPlayerType.Defensive };
            gameStoreService.addVirtualPlayerToGame.resolves(GameTestHelper.mockPlayer);

            const result = await controller.addVirtualPlayerToGame('game-id', payload, 'socket-id');

            expect(result).toBe(GameTestHelper.mockPlayer);
            expect(gameStoreService.addVirtualPlayerToGame.calledOnceWithExactly('game-id', VirtualPlayerType.Defensive, 'socket-id')).toBe(true);
        });
    });

    describe('removePlayerFromGame', () => {
        it('should remove player from game', async () => {
            gameStoreService.removePlayerFromGame.resolves();

            await controller.removePlayerFromGame('game-id', 'player-id', 'socket-id');

            expect(gameStoreService.removePlayerFromGame.calledOnceWithExactly('game-id', 'player-id', 'socket-id')).toBe(true);
        });
    });
});
