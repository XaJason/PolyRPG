import { PLAYER_ACTIONS_PER_TURN } from '@app/constants/game-logic.constants';
import { GameStyle } from '@common/enum/game-style.enum';
import { GameMapTestHelper } from '@common/game-map.test-helper';
import { Game, GameInfo } from '@common/interface/game.interface';
import { Player, PlayerInfo, PlayerSpecs, PlayerState, PlayerStats } from '@common/interface/player.interface';

export namespace GameTestHelper {
    export const mockPlayerSpecs: PlayerSpecs = {
        health: 5,
        speed: 5,
        attack: 5,
        defense: 10,
        style: GameStyle.Offensive,
    };

    export const mockPlayerStats: PlayerStats = {
        numberOfTurns: 0,
        numberOfBattles: 0,
        numberOfBattlesWon: 0,
        numberOfBattlesLost: 0,
        totalHealthLost: 0,
        totalDamageDealt: 0,
        visitedTilesPercentage: 0,
    };

    export const mockPlayerInfo: PlayerInfo = {
        id: '966e33c6-0a90-4234-a639-401189bf4b8b',
        name: 'Player1',
        avatarIndex: 0,
        specs: mockPlayerSpecs,
        stats: mockPlayerStats,
        isVirtual: false,
    };

    export const mockPlayerState: PlayerState = {
        remainingHealth: mockPlayerSpecs.health,
        remainingMoves: mockPlayerSpecs.speed,
        remainingActions: PLAYER_ACTIONS_PER_TURN,
        numberOfBattlesWon: 0,
        hasFlag: false,
    };

    export const mockHostPlayer: Player = {
        ...mockPlayerInfo,
        isHost: true,
        state: mockPlayerState,
    };

    export const mockPlayer: Player = {
        ...mockPlayerInfo,
        id: 'f5cabb59-e202-4414-be25-e991fc57face',
        name: 'Player2',
        isHost: false,
        state: mockPlayerState,
    };

    export const mockGameInfo: GameInfo = {
        id: '68260ab9-e245-43f6-9552-2c4b89ce2e19',
        isStarted: false,
        players: [mockHostPlayer, mockPlayer],
        maxPlayers: 4,
        minPlayers: 2,
        gameMap: GameMapTestHelper.mockGameMap,
    };

    export const mockGame: Game = {
        ...mockGameInfo,
        debugMode: false,
        currentPlayerIndex: 0,
        turnOrder: [mockHostPlayer.id, mockPlayer.id],
        stats: {
            durationInSeconds: 0,
            usedSanctuariesPercentage: 0,
            usedDoorsPercentage: 0,
            flagHoldersCount: 0,
            globalVisitedTilesPercentage: 0,
        },
    };

    export const mockGameWithId = (gameId: string): Game => ({
        ...mockGame,
        id: gameId,
    });
}
