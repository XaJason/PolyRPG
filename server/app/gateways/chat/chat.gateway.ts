import { ChatEvents } from '@common/enum/chat-events.enum';
import { RoomMessagePayload } from '@common/interface/chat-message.interface';
import { Injectable, Logger } from '@nestjs/common';
import { OnGatewayConnection, OnGatewayDisconnect, SubscribeMessage, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({ cors: { origin: '*' } })
@Injectable()
export class ChatGateway implements OnGatewayConnection, OnGatewayDisconnect {
    @WebSocketServer() private server: Server;

    constructor(private readonly logger: Logger) {}

    @SubscribeMessage(ChatEvents.JoinRoom)
    joinRoom(socket: Socket, roomId: string) {
        socket.join(roomId);
    }

    @SubscribeMessage(ChatEvents.LeaveRoom)
    leaveRoom(socket: Socket, roomId: string) {
        socket.leave(roomId);
    }

    @SubscribeMessage(ChatEvents.RoomMessage)
    roomMessage(socket: Socket, payload: RoomMessagePayload) {
        if (socket.rooms.has(payload.roomId)) {
            const messageToSend = {
                user: socket.id,
                text: payload.message,
                time: new Date().toISOString(),
                isMe: false,
            };
            this.server.to(payload.roomId).emit(ChatEvents.RoomMessage, messageToSend);
            return true;
        }
        return false;
    }

    handleConnection(socket: Socket) {
        this.logger.log(`Connexion par l'utilisateur avec id : ${socket.id}`);
    }

    handleDisconnect(socket: Socket) {
        this.logger.log(`Déconnexion par l'utilisateur avec id : ${socket.id}`);
    }
}
