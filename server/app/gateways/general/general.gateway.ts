import { GameEvents } from '@common/enum/game-events.enum';
import { Injectable } from '@nestjs/common';
import {
    SubscribeMessage,
    WebSocketGateway,
    WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

@WebSocketGateway({ cors: { origin: '*' }, namespace: '/' })
@Injectable()
export class GeneralGateway {
    @WebSocketServer() private server: Server;

    @SubscribeMessage('joinAdminRoom')
    handleJoinAdmin(socket: Socket) {
        socket.join('admin-room');
    }

    emitGameUpdate() {
        this.server.to('admin-room').emit(GameEvents.RequestReload);
    }
}