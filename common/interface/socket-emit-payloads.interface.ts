import { Game } from "./game.interface";
import { PlayerInfo } from "./player.interface";

export interface JoinGameLobbyPayload {
    gameId: string;
    playerId: string;
}

export interface JoinPlayerCreationPayload {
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
