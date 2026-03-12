import { Game } from "./game.interface";
import { PlayerInfo } from "./player.interface";
import { Direction } from "@common/enum/direction.enum";
import { TurnState } from "@common/enum/turn-state.enum";
import { Coordinate } from "@common/interface/coordinate.interface";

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

export interface LobbyNotificationPayload {
    message: string;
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

// Client events interfaces

export interface PlayerMovePayload {
    gameId: string;
    playerId: string;
    direction: Direction;
}

export interface PlayerAttackPayload {
    gameId: string;
    playerId: string;
    direction: Direction;
}

export interface EndTurnPayload {
    gameId: string;
    playerId: string;
}

export interface GiveUpPayload {
    gameId: string;
    playerId: string;
}

export interface SetDebugModePayload {
    gameId: string;
    debugMode: boolean;
}

// Server events interfaces

export interface PlayerMovedPayload {
    playerMovedId: string;
}

export interface PlayerAttackedPayload {
    playerAtackerId: string;
    playerAttackedId: string;
}

export interface TurnInfoPayload {
    playerInTurnId: string;
    turnState: TurnState;
}

export interface PlayerLeftPayload {
    leavingPlayerId: string;
}

export interface MovesInfoPayload {
    moves: Coordinate[];
}

export interface CountdownInfoPayload {
    countdown: number;
}

export interface DebugInfoPayload {
    isDebugActive: boolean;
}

export interface GameOverPayload {
    winnerPlayerId: string;
}
