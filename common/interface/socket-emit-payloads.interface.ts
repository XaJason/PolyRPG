import { Game } from "./game.interface";
import { PlayerInfo } from "./player.interface";
import { Coordinate } from "./coordinate.interface";
import { TurnState } from "@common/enum/turn-state.enum";
import { Direction } from "@common/enum/direction.enum";
import { TileInfo } from "./tile-info.interface";

export interface JoinGameLobbyPayload {
    gameId: string;
}

export interface JoinGamePayload {
    gameId: string;
    playerId: string;
}

export interface JoinChatRoomPayload {
    gameId: string;
}
export interface GameStateChangedPayload {
    game: Game;
}

export interface TakenAvatarsPayload {
    takenAvatars: number[];
}

export interface AvatarUpdatePayload {
    avatarIndex: number;
    gameId: string;
}

export interface AvatarPayload {
    avatarIndex: number;
}

export interface PlayerJoinedPayload {
    player: PlayerInfo;
}

export interface PlayerDisconnectedPayload {
    playerId: string;
}

export interface PlayerKickPayload {
    gameId: string;
    kickedPlayerId: string;
}

export interface ClosedGameRoomPayload {
    reason: string;
}

export interface SendMessagePayload {
    message: string;
    gameId: string;
}

export interface ReceiveMessagePayload {
    message: string;
    senderName: string;
    time: string;
}

export interface GetPossibleMovesPayload {
    gameId: string;
    playerId: string;
}

export interface PossibleMovesPayload {
    moves: Coordinate[];
}

export interface TileInfoPayload {
    info: TileInfo;
}

export interface GetTileInfoPayload {
    gameId: string;
    tileCoordinate: Coordinate;
}

export interface PlayerActionPayload {
    gameId: string;
    playerId: string;
    direction: Direction;
}

export interface TurnInfoPayload {
    turnState: TurnState;
    currentPlayerId: string;
}

export interface CountDownPayload {
    countdown: number;
}

export interface StartGamePayload {
    gameId: string;
}

export interface EndTurnPayload {
    gameId: string;
    playerId: string;
}
