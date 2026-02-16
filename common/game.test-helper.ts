import { GameStyle } from './enum/game-style.enum';
import { Game, GameInfo } from './interface/game.interface';
import { Player, PlayerInfo, PlayerState, PlayerStats } from './interface/player.interface';
import { GameMapTestHelper } from './game-map.test-helper';

export class GameTestHelper {
    static readonly mockPlayerStats: PlayerStats = {
        health: 5,
        speed: 5,
        attack: 5,
        defense: 10,
        style: GameStyle.Offensive
    }

    static readonly mockPlayerInfo: PlayerInfo = {
        id: '966e33c6-0a90-4234-a639-401189bf4b8b', name: 'Player1',
        avatarIndex: 0,
        stats: GameTestHelper.mockPlayerStats
    };

    static readonly mockPlayerState: PlayerState = {
        remainingHealth: GameTestHelper.mockPlayerStats.health,
        remainingMoves: GameTestHelper.mockPlayerStats.speed,
        remainingActions: 1,
        numberOfBattlesWon: 0,
    };

    static readonly mockHostPlayer: Player = {
        ...GameTestHelper.mockPlayerInfo,
        isHost: true,
        state: GameTestHelper.mockPlayerState,
    };

    static readonly mockPlayer: Player = {
        ...GameTestHelper.mockPlayerInfo,
        id: 'f5cabb59-e202-4414-be25-e991fc57face',
        name: 'Player2',
        isHost: false,
        state: GameTestHelper.mockPlayerState,
    };

    static readonly mockGameInfo: GameInfo = {
        id: '68260ab9-e245-43f6-9552-2c4b89ce2e19',
        isStarted: false,
        players: [GameTestHelper.mockHostPlayer, GameTestHelper.mockPlayer],
        maxPlayers: 4,
        minPlayers: 2,
        gameMap: GameMapTestHelper.mockGameMap,
    };

    static readonly mockGame: Game = {
        ...GameTestHelper.mockGameInfo,
        debugMode: false,
        currentPlayerIndex: 0,
        turnOrder: [GameTestHelper.mockHostPlayer.id, GameTestHelper.mockPlayer.id],
    };

    static readonly mockGameWithId = (gameId: string): Game => ({
        ...GameTestHelper.mockGame,
        id: gameId,
    });
}
