import { GameEvents } from '@common/enum/game-events.enum';
import { Injectable, OnModuleDestroy } from '@nestjs/common';
import {
    SubscribeMessage,
    WebSocketGateway,
    WebSocketServer,
} from '@nestjs/websockets';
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

    @SubscribeMessage('joinAdminRoom')
    handleJoinAdmin(socket: Socket) {
        socket.join('admin-room');
    }

    emitGameUpdate() {
        this.server.to('admin-room').emit(GameEvents.RequestReload);
    }
}