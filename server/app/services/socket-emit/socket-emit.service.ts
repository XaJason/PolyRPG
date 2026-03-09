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

    emitGameStarted(gameId: string): void {
        this.generalGateway.getServer().to(GeneralGateway.buildRoomName(SocketRooms.GameRoom, gameId)).emit(SocketEvents.GameStarted);
    }

    emitPlayerMoved(gameId: string, data: PlayerMovedPayload): void {
        this.generalGateway.getServer().to(GeneralGateway.buildRoomName(SocketRooms.GameRoom, gameId)).emit(SocketEvents.PlayerMoved, data);
    }

    emitPlayerAttacked(gameId: string, data: PlayerAttackedPayload): void {
        this.generalGateway.getServer().to(GeneralGateway.buildRoomName(SocketRooms.GameRoom, gameId)).emit(SocketEvents.PlayerAttacked, data);
    }

    emitTurnInfo(gameId: string, data: TurnInfoPayload): void {
        this.generalGateway.getServer().to(GeneralGateway.buildRoomName(SocketRooms.GameRoom, gameId)).emit(SocketEvents.TurnInfo, data);
    }

    emitPlayerLeft(gameId: string, data: PlayerLeftPayload): void {
        this.generalGateway.getServer().to(GeneralGateway.buildRoomName(SocketRooms.GameRoom, gameId)).emit(SocketEvents.PlayerLeft, data);
    }

    emitPossibleMoves(socketId: string, data: MovesInfoPayload): void {
        this.generalGateway.getServer().to(socketId).emit(SocketEvents.MovesInfo, data);
    }

    emitTileInfo(socketId: string, data: TileInfoPayload): void {
        this.generalGateway.getServer().to(socketId).emit(SocketEvents.TileInfo, data);
    }

    emitCountdownInfo(gameId: string, data: CountdownInfoPayload): void {
        this.generalGateway.getServer().to(GeneralGateway.buildRoomName(SocketRooms.GameRoom, gameId)).emit(SocketEvents.CountdownInfo, data);
    }

    emitDebugInfo(gameId: string, data: DebugInfoPayload): void {
        this.generalGateway.getServer().to(GeneralGateway.buildRoomName(SocketRooms.GameRoom, gameId)).emit(SocketEvents.DebugInfo, data);
    }

    emitGameOver(gameId: string, data: GameOverPayload): void {
        this.generalGateway.getServer().to(GeneralGateway.buildRoomName(SocketRooms.GameRoom, gameId)).emit(SocketEvents.GameOver, data);
    }
}
