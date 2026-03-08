import { DomainEvents } from '@app/enum/domain-events.enum';
import { SendMessagePayloadDto } from '@app/model/dto/socket/socket-message.payload.dto';
import { AvatarUpdatePayloadDto, PlayerKickPayloadDto } from '@app/model/dto/socket/socket-player.payload.dto';
import { JoinChatRoomPayloadDto, JoinGameLobbyPayloadDto, JoinGamePayloadDto } from '@app/model/dto/socket/socket-room.payload.dto';
import { MessageSentPayload } from '@app/model/schema/events/domain-event-payloads.interface';
import { buildRoomName } from '@app/utils/socket-room.utils';
import { SocketRooms } from '@common/enum/rooms.enum';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { Injectable, OnModuleDestroy, UsePipes, ValidationPipe } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ConnectedSocket, MessageBody, OnGatewayDisconnect, SubscribeMessage, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({
    cors: {
        origin: process.env.CORS_ORIGINS?.split(',') ?? ['http://localhost:4200'],
    },
    namespace: '/',
    transports: ['websocket'],
})
@UsePipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }))
@Injectable()
export class GeneralGateway implements OnModuleDestroy, OnGatewayDisconnect {
    @WebSocketServer() private server: Server;

    private socketToPlayerMap = new Map<string, string>();

    constructor(private readonly eventEmitter: EventEmitter2) {}

    async onModuleDestroy(): Promise<void> {
        if (!this.server) return;

        return new Promise((resolve, reject) => {
            this.server.close((err) => {
                if (err) return reject(err);
                resolve();
            });
        });
    }

    @SubscribeMessage(SocketEvents.JoinGameMapRoom)
    handleJoinAdminRoom(@ConnectedSocket() socket: Socket): void {
        socket.join(SocketRooms.GameMapRoom);
    }

    @SubscribeMessage(SocketEvents.JoinAvailableGamesRoom)
    handleJoinAvailableGamesRoom(@ConnectedSocket() socket: Socket): void {
        socket.join(SocketRooms.AvailableGamesRoom);
    }

    @SubscribeMessage(SocketEvents.JoinGameLobbyRoom)
    handleJoinGameLobbyRoom(@ConnectedSocket() socket: Socket, @MessageBody() data: JoinGameLobbyPayloadDto & { playerId: string }): void {
        this.socketToPlayerMap.set(socket.id, data.playerId);
        socket.join(buildRoomName(SocketRooms.GameLobbyRoom, data.gameId));

        this.eventEmitter.emit(DomainEvents.PlayerJoinedLobbyRoom, { gameId: data.gameId, socketId: socket.id, playerId: data.playerId });
    }

    @SubscribeMessage(SocketEvents.JoinGameRoom)
    handleJoinGameRoom(@ConnectedSocket() socket: Socket, @MessageBody() data: JoinGamePayloadDto): void {
        socket.join(buildRoomName(SocketRooms.GameRoom, data.gameId));

        this.eventEmitter.emit(DomainEvents.PlayerJoinedGameRoom, {
            gameId: data.gameId,
            playerId: data.playerId,
            socketId: socket.id,
        });
    }

    @SubscribeMessage(SocketEvents.JoinChatRoom)
    handleJoinChatRoom(@ConnectedSocket() socket: Socket, @MessageBody() data: JoinChatRoomPayloadDto & { playerId?: string }): void {
        if (data.playerId) {
            this.socketToPlayerMap.set(socket.id, data.playerId);
        }
        socket.join(buildRoomName(SocketRooms.ChatRoom, data.gameId));
    }

    @SubscribeMessage(SocketEvents.AvatarTaken)
    handleAvatarTaken(@ConnectedSocket() socket: Socket, @MessageBody() data: AvatarUpdatePayloadDto): void {
        this.eventEmitter.emit(DomainEvents.AvatarTaken, { gameId: data.gameId, avatarIndex: data.avatarIndex });
    }

    @SubscribeMessage(SocketEvents.AvatarReleased)
    handleAvatarReleased(@ConnectedSocket() socket: Socket, @MessageBody() data: AvatarUpdatePayloadDto): void {
        this.eventEmitter.emit(DomainEvents.AvatarReleased, { gameId: data.gameId, avatarIndex: data.avatarIndex });
    }

    @SubscribeMessage(SocketEvents.PlayerKick)
    handlePlayerKick(@ConnectedSocket() socket: Socket, @MessageBody() data: PlayerKickPayloadDto): void {
        this.eventEmitter.emit(DomainEvents.PlayerKick, {
            gameId: data.gameId,
            kickedPlayerId: data.kickedPlayerId,
            requesterSocketId: socket.id,
        });
    }

    @SubscribeMessage(SocketEvents.SendMessage)
    handleSendMessage(@ConnectedSocket() socket: Socket, @MessageBody() data: SendMessagePayloadDto): void {
        const playerId = this.socketToPlayerMap.get(socket.id);
        const rawGameId = data.gameId.replace(SocketRooms.ChatRoom, '');

        const messageData: MessageSentPayload = {
            ...data,
            gameId: rawGameId,
            socketId: socket.id,
            playerId,
        };
        this.eventEmitter.emit(DomainEvents.MessageSent, messageData);
    }

    getServer(): Server {
        return this.server;
    }

    handleDisconnect(@ConnectedSocket() socket: Socket): void {
        const playerId = this.socketToPlayerMap.get(socket.id);
        this.socketToPlayerMap.delete(socket.id);
        this.eventEmitter.emit(DomainEvents.PlayerSocketDisconnected, {
            socketId: socket.id,
            playerId,
        });
    }
}
