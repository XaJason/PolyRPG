import { GameMap } from "./game-map.interface";
import { Player } from "./player.interface";

export interface Game {
    id: string;
    players: Player[];
    maxPlayers: number;
    minPlayers: number;
    gameMap: GameMap;
}
