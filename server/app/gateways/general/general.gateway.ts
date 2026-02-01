import { GameEvents } from '@common/enum/game-events.enum';
import { SocketRooms } from '@common/enum/rooms.enum';
import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { SubscribeMessage, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({ cors: { origin: '*' }, namespace: '/' })
@Injectable()
export class GeneralGateway implements OnModuleDestroy {
    @WebSocketServer() private server: Server;

    onModuleDestroy() {
        if (this.server && typeof this.server.close === 'function') {
            this.server.close();
        }
    }

    @SubscribeMessage(GameEvents.JOIN_ADMIN_ROOM)
    handleJoinAdmin(socket: Socket) {
        socket.join(SocketRooms.ADMIN_ROOM);
    }

    emitGameUpdate() {
        this.server.to(SocketRooms.ADMIN_ROOM).emit(GameEvents.REQUEST_RELOAD);
    }
}
