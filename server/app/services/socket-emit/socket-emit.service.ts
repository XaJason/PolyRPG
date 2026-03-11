import { GeneralGateway } from '@app/gateways/general/general.gateway';
import { buildRoomName } from '@app/utils/socket-room.utils';
import { SocketRooms } from '@common/enum/rooms.enum';
import { SocketEvents } from '@common/enum/socket-events.enum';
import {
    AvatarPayload,
    ClosedGameRoomPayload,
    GameStateChangedPayload,
    PlayerDisconnectedPayload,
    PlayerJoinedPayload,
    ReceiveMessagePayload,
    TakenAvatarsPayload,
} from '@common/interface/socket-emit-payloads.interface';
import { Injectable } from '@nestjs/common';

@Injectable()
export class SocketEmitService {
    public constructor(private readonly generalGateway: GeneralGateway) {}

    public emitGameMapUpdate(): void {
        this.generalGateway.getServer().to(SocketRooms.GameMapRoom).emit(SocketEvents.GameMapUpdated);
    }

    public emitAvailableGamesUpdate(): void {
        this.generalGateway.getServer().to(SocketRooms.AvailableGamesRoom).emit(SocketEvents.AvailableGamesUpdated);
    }

    public emitUpdateGame(data: GameStateChangedPayload): void {
        this.generalGateway.getServer().to(buildRoomName(SocketRooms.GameLobbyRoom, data.game.id)).emit(SocketEvents.GameStateChanged, data);
    }

    public emitPlayerJoined(gameId: string, data: PlayerJoinedPayload): void {
        this.generalGateway.getServer().to(buildRoomName(SocketRooms.GameRoom, gameId)).emit(SocketEvents.PlayerJoined, data);
    }

    public emitTakenAvatars(socketId: string, data: TakenAvatarsPayload): void {
        this.generalGateway.getServer().to(socketId).emit(SocketEvents.TakenAvatars, data);
    }

    public emitAvatarTaken(gameId: string, data: AvatarPayload): void {
        this.generalGateway.getServer().to(buildRoomName(SocketRooms.GameLobbyRoom, gameId)).emit(SocketEvents.AvatarTaken, data);
    }

    public emitAvatarReleased(gameId: string, data: AvatarPayload): void {
        this.generalGateway.getServer().to(buildRoomName(SocketRooms.GameLobbyRoom, gameId)).emit(SocketEvents.AvatarReleased, data);
    }

    public emitPlayerDisconnected(gameId: string, data: PlayerDisconnectedPayload): void {
        this.generalGateway.getServer().to(buildRoomName(SocketRooms.GameRoom, gameId)).emit(SocketEvents.PlayerDisconnected, data);
    }

    public emitClosedGameRoom(socketId: string, data: ClosedGameRoomPayload): boolean {
        const socket = this.generalGateway.getServer()?.sockets?.sockets?.get(socketId);
        if (!socket) return false;

        socket.emit(SocketEvents.ClosedGameRoom, data);
        socket.disconnect(true);
        return true;
    }

    public emitClosedGameRoomToLobby(gameId: string, data: ClosedGameRoomPayload): void {
        const room = buildRoomName(SocketRooms.GameLobbyRoom, gameId);
        const server = this.generalGateway.getServer();
        server.to(room).emit(SocketEvents.ClosedGameRoom, data);
        server.in(room).disconnectSockets(true);
    }

    public emitReceivedMessage(gameId: string, data: ReceiveMessagePayload, senderSocketId?: string): void {
        const roomName = buildRoomName(SocketRooms.ChatRoom, gameId);

        if (senderSocketId) {
            this.generalGateway.getServer().to(roomName).except(senderSocketId).emit(SocketEvents.MessageReceived, data);
        }
    }
}
