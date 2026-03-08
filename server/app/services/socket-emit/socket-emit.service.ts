import { Injectable } from '@nestjs/common';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { SocketRooms } from '@common/enum/rooms.enum';
import { GeneralGateway } from '@app/gateways/general/general.gateway';
import {
    AvatarPayload,
    ClosedGameRoomPayload,
    GameStateChangedPayload,
    PlayerDisconnectedPayload,
    PlayerJoinedPayload,
    ReceiveMessagePayload,
    TakenAvatarsPayload,
    PossibleMovesPayload,
    TileInfoPayload,
    TurnInfoPayload,
    CountDownPayload,
} from '@common/interface/socket-emit-payloads.interface';

@Injectable()
export class SocketEmitService {
    constructor(private readonly generalGateway: GeneralGateway) {}

    emitGameMapUpdate(): void {
        this.generalGateway.getServer().to(SocketRooms.GameMapRoom).emit(SocketEvents.GameMapUpdated);
    }

    emitAvailableGamesUpdate(): void {
        this.generalGateway.getServer().to(SocketRooms.AvailableGamesRoom).emit(SocketEvents.AvailableGamesUpdated);
    }

    emitUpdateGame(data: GameStateChangedPayload): void {
        this.generalGateway
            .getServer()
            .to(GeneralGateway.buildRoomName(SocketRooms.GameLobbyRoom, data.game.id))
            .emit(SocketEvents.GameStateChanged, data);
    }

    emitPlayerJoined(gameId: string, data: PlayerJoinedPayload): void {
        this.generalGateway.getServer().to(GeneralGateway.buildRoomName(SocketRooms.GameRoom, gameId)).emit(SocketEvents.PlayerJoined, data);
    }

    emitTakenAvatars(socketId: string, data: TakenAvatarsPayload): void {
        this.generalGateway.getServer().to(socketId).emit(SocketEvents.TakenAvatars, data);
    }

    emitAvatarTaken(gameId: string, data: AvatarPayload): void {
        this.generalGateway.getServer().to(GeneralGateway.buildRoomName(SocketRooms.GameLobbyRoom, gameId)).emit(SocketEvents.AvatarTaken, data);
    }

    emitAvatarReleased(gameId: string, data: AvatarPayload): void {
        this.generalGateway.getServer().to(GeneralGateway.buildRoomName(SocketRooms.GameLobbyRoom, gameId)).emit(SocketEvents.AvatarReleased, data);
    }

    emitPlayerDisconnected(gameId: string, data: PlayerDisconnectedPayload): void {
        this.generalGateway.getServer().to(GeneralGateway.buildRoomName(SocketRooms.GameRoom, gameId)).emit(SocketEvents.PlayerDisconnected, data);
    }

    emitClosedGameRoom(socketId: string, data: ClosedGameRoomPayload): boolean {
        const socket = this.generalGateway.getServer().sockets.sockets.get(socketId);
        if (!socket) return false;

        socket.emit(SocketEvents.ClosedGameRoom, data);
        socket.disconnect(true);
        return true;
    }

    emitReceivedMessage(gameId: string, data: ReceiveMessagePayload): void {
        this.generalGateway.getServer().to(GeneralGateway.buildRoomName(SocketRooms.ChatRoom, gameId)).emit(SocketEvents.MessageReceived, data);
    }

    emitPossibleMoves(socketId: string, data: PossibleMovesPayload): void {
        this.generalGateway.getServer().to(socketId).emit(SocketEvents.MovesReceived, data);
    }

    emitTileInfo(socketId: string, data: TileInfoPayload): void {
        this.generalGateway.getServer().to(socketId).emit(SocketEvents.TileInfoReceived, data);
    }

    emitTurnInfo(gameId: string, data: TurnInfoPayload): void {
        this.generalGateway.getServer().to(GeneralGateway.buildRoomName(SocketRooms.GameRoom, gameId)).emit(SocketEvents.TurnStarting, data);
    }

    emitTurnCountdown(gameId: string, data: CountDownPayload): void {
        this.generalGateway.getServer().to(GeneralGateway.buildRoomName(SocketRooms.GameRoom, gameId)).emit(SocketEvents.TurnActive, data);
    }
}
