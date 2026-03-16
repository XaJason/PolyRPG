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
    MovesPayload,
    PlayerAttackedPayload,
    PlayerJoinedPayload,
    PlayerLeftPayload,
    PlayerMovedPayload,
    PlayerTeleportedPayload,
    ReceiveMessagePayload,
    TakenAvatarsPayload,
    TurnStartedPayload,
    TurnStartingPayload,
} from '@common/interface/socket-emit-payloads.interface';
import { Injectable } from '@nestjs/common';

@Injectable()
export class SocketEmitService {
    public constructor(private readonly generalGateway: GeneralGateway) {}

    private getServer() {
        return this.generalGateway.getServer();
    }

    public removeSocketFromGameRooms(socketId: string, gameId: string): void {
        const server = this.getServer();
        server.in(socketId).socketsLeave(buildRoomName(SocketRooms.GameRoom, gameId));
        server.in(socketId).socketsLeave(buildRoomName(SocketRooms.GameLobbyRoom, gameId));
        server.in(socketId).socketsLeave(buildRoomName(SocketRooms.ChatRoom, gameId));
    }

    public emitGameMapUpdate(): void {
        this.getServer().to(SocketRooms.GameMapRoom).emit(SocketEvents.GameMapUpdated);
    }

    public emitAvailableGamesUpdate(): void {
        this.getServer().to(SocketRooms.AvailableGamesRoom).emit(SocketEvents.AvailableGamesUpdated);
    }

    public emitUpdateGame(data: GameStateChangedPayload): void {
        const roomName = buildRoomName(SocketRooms.GameLobbyRoom, data.game.id);
        this.getServer().to(roomName).emit(SocketEvents.GameStateChanged, data);
    }

    public emitLobbyNotification(gameId: string, data: LobbyNotificationPayload, excludedSocketId?: string): void {
        const roomName = buildRoomName(SocketRooms.GameLobbyRoom, gameId);
        const server = this.getServer().to(roomName);

        if (excludedSocketId) {
            server.except(excludedSocketId).emit(SocketEvents.LobbyNotification, data);
            return;
        }

        server.emit(SocketEvents.LobbyNotification, data);
    }

    public emitPlayerJoined(gameId: string, data: PlayerJoinedPayload): void {
        const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.PlayerJoined, data);
    }

    public emitTakenAvatars(socketId: string, data: TakenAvatarsPayload): void {
        this.getServer().to(socketId).emit(SocketEvents.TakenAvatars, data);
    }

    public emitAvatarTaken(gameId: string, data: AvatarPayload): void {
        const roomName = buildRoomName(SocketRooms.GameLobbyRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.AvatarTaken, data);
    }

    public emitAvatarReleased(gameId: string, data: AvatarPayload): void {
        const roomName = buildRoomName(SocketRooms.GameLobbyRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.AvatarReleased, data);
    }

    public emitPlayerDisconnected(gameId: string): void {
        const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.PlayerDisconnected);
    }

    public emitClosedGameRoom(socketId: string, gameId: string, data: ClosedGameRoomPayload): boolean {
        const server = this.getServer();
        this.removeSocketFromGameRooms(socketId, gameId);
        server.to(socketId).emit(SocketEvents.ClosedGameRoom, data);
        return true;
    }

    public emitClosedGameRoomToLobby(gameId: string, data: ClosedGameRoomPayload): void {
        const lobbyRoom = buildRoomName(SocketRooms.GameLobbyRoom, gameId);
        const server = this.getServer();
        server.to(lobbyRoom).emit(SocketEvents.ClosedGameRoom, data);
        server.in(lobbyRoom).socketsLeave(lobbyRoom);
    }

    public emitReceivedMessage(gameId: string, data: ReceiveMessagePayload, senderSocketId?: string): void {
        const roomName = buildRoomName(SocketRooms.ChatRoom, gameId);

        if (!senderSocketId) return;

        const roomChannel = this.getServer().to(roomName);
        roomChannel.except(senderSocketId).emit(SocketEvents.MessageReceived, data);
    }

    public emitGameStarting(gameId: string, data: GameStartedPayload): void {
        const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.GameStarting, data);
    }

    public emitGameStarted(gameId: string): void {
        const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.GameStarted);
    }

    public emitPlayerMoved(gameId: string, data: PlayerMovedPayload): void {
        const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.PlayerMoved, data);
    }

    public emitPlayerAttacked(gameId: string, data: PlayerAttackedPayload): void {
        const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.PlayerAttacked, data);
    }

    public emitTurnStarting(gameId: string, data: TurnStartingPayload): void {
        const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.TurnStarting, data);
    }

    public emitMoves(socketId: string, data: MovesPayload): void {
        this.generalGateway.getServer().to(socketId).emit(SocketEvents.Moves, data);
    }

    public emitTurnStarted(gameId: string, data: TurnStartedPayload): void {
        const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.TurnStarted, data);
    }

    public emitTurnEnded(gameId: string): void {
        const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.TurnEnded);
    }

    public emitPlayerTeleported(gameId: string, data: PlayerTeleportedPayload): void {
        const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.PlayerTeleported, data);
    }

    public emitPlayerLeft(gameId: string, data: PlayerLeftPayload): void {
        const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.PlayerLeft, data);
    }

    public emitCountdownInfo(gameId: string, data: CountdownInfoPayload): void {
        const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.CountdownInfo, data);
    }

    public emitDebugInfo(gameId: string, data: DebugInfoPayload): void {
        const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.DebugInfo, data);
    }

    public emitGameOver(gameId: string, data: GameOverPayload): void {
        const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.GameOver, data);
    }

    public emitGameCancelled(gameId: string): void {
        const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.GameCancelled);
    }
}
