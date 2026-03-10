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
    PlayerMovedPayload,
    PlayerAttackedPayload,
    TurnInfoPayload,
    PlayerLeftPayload,
    MovesInfoPayload,
    TileInfoPayload,
    CountdownInfoPayload,
    DebugInfoPayload,
    GameOverPayload,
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
        const socket = this.generalGateway.getServer().sockets.sockets.get(socketId);
        if (!socket) return false;

        socket.emit(SocketEvents.ClosedGameRoom, data);
        socket.disconnect(true);
        return true;
    }

    public emitReceivedMessage(gameId: string, data: ReceiveMessagePayload, senderSocketId?: string): void {
        const roomName = buildRoomName(SocketRooms.ChatRoom, gameId);

        if (senderSocketId) {
            this.generalGateway.getServer().to(roomName).except(senderSocketId).emit(SocketEvents.MessageReceived, data);
        }
    }

    public emitGameStarted(gameId: string): void {
        this.generalGateway.getServer().to(buildRoomName(SocketRooms.GameRoom, gameId)).emit(SocketEvents.GameStarted);
    }

    public emitPlayerMoved(gameId: string, data: PlayerMovedPayload): void {
        this.generalGateway.getServer().to(buildRoomName(SocketRooms.GameRoom, gameId)).emit(SocketEvents.PlayerMoved, data);
    }

    public emitPlayerAttacked(gameId: string, data: PlayerAttackedPayload): void {
        this.generalGateway.getServer().to(buildRoomName(SocketRooms.GameRoom, gameId)).emit(SocketEvents.PlayerAttacked, data);
    }

    public emitTurnInfo(gameId: string, data: TurnInfoPayload): void {
        this.generalGateway.getServer().to(buildRoomName(SocketRooms.GameRoom, gameId)).emit(SocketEvents.TurnInfo, data);
    }

    public emitPlayerLeft(gameId: string, data: PlayerLeftPayload): void {
        this.generalGateway.getServer().to(buildRoomName(SocketRooms.GameRoom, gameId)).emit(SocketEvents.PlayerLeft, data);
    }

    public emitPossibleMoves(socketId: string, data: MovesInfoPayload): void {
        this.generalGateway.getServer().to(socketId).emit(SocketEvents.MovesInfo, data);
    }

    public emitTileInfo(socketId: string, data: TileInfoPayload): void {
        this.generalGateway.getServer().to(socketId).emit(SocketEvents.TileInfo, data);
    }

    public emitCountdownInfo(gameId: string, data: CountdownInfoPayload): void {
        this.generalGateway.getServer().to(buildRoomName(SocketRooms.GameRoom, gameId)).emit(SocketEvents.CountdownInfo, data);
    }

    public emitDebugInfo(gameId: string, data: DebugInfoPayload): void {
        this.generalGateway.getServer().to(buildRoomName(SocketRooms.GameRoom, gameId)).emit(SocketEvents.DebugInfo, data);
    }

    public emitGameOver(gameId: string, data: GameOverPayload): void {
        this.generalGateway.getServer().to(buildRoomName(SocketRooms.GameRoom, gameId)).emit(SocketEvents.GameOver, data);
    }
}
