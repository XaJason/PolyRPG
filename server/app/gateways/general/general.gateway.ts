import { SocketEvents } from '@common/enum/socket-events.enum';
import { SocketRooms } from '@common/enum/rooms.enum';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { SubscribeMessage, WebSocketGateway, WebSocketServer, ConnectedSocket, MessageBody } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { SendMessagePayload } from '@common/interface/socket-emit-payloads.interface';
import { MessageSentPayload } from '@app/model/schema/events/domain-event-payloads.interface';

@WebSocketGateway({
    cors: { origin: ['http://localhost:4200', 'https://polytechnique-montr-al.gitlab.io', 'https://67.nilon.me'] },
    namespace: '/',
    transports: ['websocket'],
})
@Injectable()
export class GeneralGateway implements OnModuleDestroy {
    @WebSocketServer() private server: Server;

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

    roomName(base: string, id: string): string {
        return `${base}${id}`;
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
    handleJoinGameLobbyRoom(@ConnectedSocket() socket: Socket, @MessageBody() data: { gameId: string }): void {
        socket.join(this.roomName(SocketRooms.GameLobbyRoom, data.gameId));

        this.eventEmitter.emit(DomainEvents.PlayerJoinedLobbyRoom, { gameId: data.gameId, socketId: socket.id });
    }

    @SubscribeMessage(SocketEvents.JoinGameRoom)
    handleJoinGameRoom(@ConnectedSocket() socket: Socket, @MessageBody() data: { gameId: string; playerId: string }): void {
        socket.join(this.roomName(SocketRooms.GameRoom, data.gameId));

        this.eventEmitter.emit(DomainEvents.PlayerJoinedGameRoom, {
            gameId: data.gameId,
            playerId: data.playerId,
            socketId: socket.id,
        });
    }

    @SubscribeMessage(SocketEvents.JoinChatRoom)
    handleJoinChatRoom(@ConnectedSocket() socket: Socket, @MessageBody() data: { gameId: string }): void {
        socket.join(this.roomName(SocketRooms.ChatRoom, data.gameId));
    }

    @SubscribeMessage(SocketEvents.AvatarTaken)
    handleAvatarTaken(@ConnectedSocket() socket: Socket, @MessageBody() data: { gameId: string; avatarIndex: number }): void {
        this.eventEmitter.emit(DomainEvents.AvatarTaken, { gameId: data.gameId, avatarIndex: data.avatarIndex });
    }

    @SubscribeMessage(SocketEvents.AvatarReleased)
    handleAvatarReleased(@ConnectedSocket() socket: Socket, @MessageBody() data: { gameId: string; avatarIndex: number }): void {
        this.eventEmitter.emit(DomainEvents.AvatarReleased, { gameId: data.gameId, avatarIndex: data.avatarIndex });
    }

    @SubscribeMessage(SocketEvents.PlayerKick)
    handlePlayerKick(@ConnectedSocket() socket: Socket, @MessageBody() data: { gameId: string; playerId: string; kickedPlayerId: string }): void {
        this.eventEmitter.emit(DomainEvents.PlayerKick, {
            gameId: data.gameId,
            kickedPlayerId: data.kickedPlayerId,
            requesterSocketId: socket.id,
        });
    }

    @SubscribeMessage(SocketEvents.SendMessage)
    handleSendMessage(@ConnectedSocket() socket: Socket, @MessageBody() data: SendMessagePayload): void {
        const messageData: MessageSentPayload = {
            ...data,
            socketId: socket.id,
        };
        this.eventEmitter.emit(DomainEvents.MessageSent, messageData);
    }

    getServer(): Server {
        return this.server;
    }

    handleDisconnect(socket: Socket): void {
        this.eventEmitter.emit(DomainEvents.PlayerSocketDisconnected, {
            socketId: socket.id,
        });
    }
}
