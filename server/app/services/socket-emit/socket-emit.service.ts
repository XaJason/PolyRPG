import { GeneralGateway } from '@app/gateways/general/general.gateway';
import { buildRoomName } from '@app/utils/socket-room.utils';
import { SocketRooms } from '@common/enum/rooms.enum';
import { SocketEvents } from '@common/enum/socket-events.enum';
import {
    AvatarPayload,
    ClosedGameRoomPayload,
    CountdownInfoPayload,
    DebugInfoPayload,
    GameOverPayload,
    GameStartedPayload,
    GameStateChangedPayload,
    LobbyNotificationPayload,
    PlayerAttackedPayload,
    PlayerJoinedPayload,
    PlayerLeftPayload,
    PlayerMovedPayload,
    ReceiveMessagePayload,
    TakenAvatarsPayload,
    TurnStartingPayload,
} from '@common/interface/socket-emit-payloads.interface';
import { Injectable } from '@nestjs/common';

const CLOSED_GAME_ROOM_DISCONNECT_DELAY_MS = 500;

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

    public emitLobbyNotification(gameId: string, data: LobbyNotificationPayload, excludedSocketId?: string): void {
        const roomName = buildRoomName(SocketRooms.GameLobbyRoom, gameId);
        const server = this.generalGateway.getServer().to(roomName);

        if (excludedSocketId) {
            server.except(excludedSocketId).emit(SocketEvents.LobbyNotification, data);
            return;
        }

        server.emit(SocketEvents.LobbyNotification, data);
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

    public emitPlayerDisconnected(gameId: string): void {
        this.generalGateway.getServer().to(buildRoomName(SocketRooms.GameRoom, gameId)).emit(SocketEvents.PlayerDisconnected);
    }

    public emitClosedGameRoom(socketId: string, data: ClosedGameRoomPayload): boolean {
        const socket = this.generalGateway.getSocketById(socketId);
        if (!socket) return false;

        socket.emit(SocketEvents.ClosedGameRoom, data);
        // Defer the forced disconnect so the client can process the reasoned event first.
        setTimeout(() => {
            for (const room of socket.rooms) {
                socket.leave(room);
            }
        }, CLOSED_GAME_ROOM_DISCONNECT_DELAY_MS);
        return true;
    }

    public emitClosedGameRoomToLobby(gameId: string, data: ClosedGameRoomPayload): void {
        const room = buildRoomName(SocketRooms.GameLobbyRoom, gameId);
        const server = this.generalGateway.getServer();
        server.to(room).emit(SocketEvents.ClosedGameRoom, data);
        server.in(room).socketsLeave(room);
    }

    public emitReceivedMessage(gameId: string, data: ReceiveMessagePayload, senderSocketId?: string): void {
        const roomName = buildRoomName(SocketRooms.ChatRoom, gameId);

        if (senderSocketId) {
            this.generalGateway.getServer().to(roomName).except(senderSocketId).emit(SocketEvents.MessageReceived, data);
        }
    }

    public emitGameStarted(gameId: string, data: GameStartedPayload): void {
        this.generalGateway.getServer().to(buildRoomName(SocketRooms.GameRoom, gameId)).emit(SocketEvents.GameStarted, data);
    }

    public emitPlayerMoved(gameId: string, data: PlayerMovedPayload): void {
        this.generalGateway.getServer().to(buildRoomName(SocketRooms.GameRoom, gameId)).emit(SocketEvents.PlayerMoved, data);
    }

    public emitPlayerAttacked(gameId: string, data: PlayerAttackedPayload): void {
        this.generalGateway.getServer().to(buildRoomName(SocketRooms.GameRoom, gameId)).emit(SocketEvents.PlayerAttacked, data);
    }

    public emitTurnStarting(gameId: string, data: TurnStartingPayload): void {
        this.generalGateway.getServer().to(buildRoomName(SocketRooms.GameRoom, gameId)).emit(SocketEvents.TurnStarting, data);
    }

    public emitTurnStarted(gameId: string): void {
        this.generalGateway.getServer().to(buildRoomName(SocketRooms.GameRoom, gameId)).emit(SocketEvents.TurnStarted);
    }

    public emitTurnEnded(gameId: string): void {
        this.generalGateway.getServer().to(buildRoomName(SocketRooms.GameRoom, gameId)).emit(SocketEvents.TurnEnded);
    }

    public emitPlayerLeft(gameId: string, data: PlayerLeftPayload): void {
        this.generalGateway.getServer().to(buildRoomName(SocketRooms.GameRoom, gameId)).emit(SocketEvents.PlayerLeft, data);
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

    public emitGameCancelled(gameId: string): void {
        this.generalGateway.getServer().to(buildRoomName(SocketRooms.GameRoom, gameId)).emit(SocketEvents.GameCancelled);
    }
}
