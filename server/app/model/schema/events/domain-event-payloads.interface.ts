import {
    EndTurnPayload,
    FlagTransferRequestPayload,
    FlagTransferResponsePayload,
    SanctuaryInteractionPayload,
    SendMessagePayload,
    SetDebugModePayload,
    TeleportPayload,
} from '@common/interface/socket-emit-payloads.interface';

export interface PlayerJoinedLobbyRoomPayload {
    gameId: string;
    socketId: string;
}
export interface PlayerJoinedGameRoomPayload {
    gameId: string;
    playerId: string;
    socketId: string;
}

export interface GameJoinedPayload {
    gameId: string;
    playerId: string;
}

export interface PlayerSocketDisconnectedPayload {
    socketId: string;
    playerId?: string;
}

export interface AvatarTakenPayload {
    gameId: string;
    avatarIndex: number;
}

export interface AvatarReleasedPayload {
    gameId: string;
    avatarIndex: number;
}

export interface InternalPlayerKickPayload {
    gameId: string;
    kickedPlayerId: string;
    requesterSocketId: string;
}

export interface InternalSetDebugModePayload extends SetDebugModePayload {
    socketId: string;
}

export interface InternalFlagTransferredPayload {
    gameId: string;
    toPlayerName: string;
    fromPlayerName?: string;
}

export interface InternalGiveUpPayload {
    gameId: string;
    playerId: string;
    alreadyRemoved?: boolean;
    wasCurrentPlayer?: boolean;
}

export interface DisconnectMidFightPayload {
    gameId: string;
    playerId: string;
}

export interface InternalEndTurnPayload extends EndTurnPayload {
    socketId: string;
}

export interface InternalTeleportPayload extends TeleportPayload {
    socketId: string;
}

export interface InternalSanctuaryInteractionPayload extends SanctuaryInteractionPayload {
    socketId: string;
}

export interface MessageSentPayload extends SendMessagePayload {
    socketId: string;
}

export interface InternalPauseTurnPayload {
    gameId: string;
}

export interface InternalResumeTurnPayload {
    gameId: string;
}

export interface InternalFlagTransferRequestPayload extends FlagTransferRequestPayload {
    socketId: string;
}

export interface InternalFlagTransferResponsePayload extends FlagTransferResponsePayload {
    socketId: string;
}

export interface InternalGameOverPayload {
    gameId: string;
}
