import { GameMap } from "./game-map.interface";
import { Player, PlayerInfo } from "./player.interface";

export interface CreateGameRequest {
    playerInfo: PlayerInfo;
    gameMapId: string;
}

export interface GameInfo {
    id: string;
    isStarted: boolean;
    players: Player[];
    maxPlayers: number;
    minPlayers: number;
    gameMap: GameMap;
}
export interface Game extends GameInfo {
    debugMode: boolean;
    currentPlayerIndex: number;
    turnOrder: string[];
    inCombat: [Player, Player];
}
