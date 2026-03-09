import { SocketEvents } from '@common/enum/socket-events.enum';
import { SocketRooms } from '@common/enum/rooms.enum';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { Injectable, OnModuleDestroy, UsePipes, ValidationPipe } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { SubscribeMessage, WebSocketGateway, WebSocketServer, ConnectedSocket, MessageBody, OnGatewayDisconnect } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { MessageSentPayload } from '@app/model/schema/events/domain-event-payloads.interface';
import { JoinChatRoomPayloadDto, JoinGameLobbyPayloadDto, JoinGamePayloadDto } from '@app/model/dto/socket/socket-room.payload.dto';
import { SendMessagePayloadDto } from '@app/model/dto/socket/socket-message.payload.dto';
import { AvatarUpdatePayloadDto, PlayerKickPayloadDto } from '@app/model/dto/socket/socket-player.payload.dto';
import { GetMovesPayloadDto, GetTileInfoPayloadDto } from '@app/model/dto/socket/socket-game-info-request.payload.dto';
import { PlayerMovePayloadDto, PlayerAttackPayloadDto } from '@app/model/dto/socket/socket-game-action.payload.dto';
import { GameInteractionPayloadDto } from '@app/model/dto/socket/socket-game-interaction.payload.dto';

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

    static buildRoomName(base: string, id: string): string {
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
    handleJoinGameLobbyRoom(@ConnectedSocket() socket: Socket, @MessageBody() data: JoinGameLobbyPayloadDto): void {
        socket.join(GeneralGateway.buildRoomName(SocketRooms.GameLobbyRoom, data.gameId));

        this.eventEmitter.emit(DomainEvents.PlayerJoinedLobbyRoom, { gameId: data.gameId, socketId: socket.id });
    }

    @SubscribeMessage(SocketEvents.JoinGameRoom)
    handleJoinGameRoom(@ConnectedSocket() socket: Socket, @MessageBody() data: JoinGamePayloadDto): void {
        socket.join(GeneralGateway.buildRoomName(SocketRooms.GameRoom, data.gameId));

        this.eventEmitter.emit(DomainEvents.PlayerJoinedGameRoom, {
            gameId: data.gameId,
            playerId: data.playerId,
            socketId: socket.id,
        });
    }

    @SubscribeMessage(SocketEvents.JoinChatRoom)
    handleJoinChatRoom(@ConnectedSocket() socket: Socket, @MessageBody() data: JoinChatRoomPayloadDto): void {
        socket.join(GeneralGateway.buildRoomName(SocketRooms.ChatRoom, data.gameId));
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

    @SubscribeMessage(SocketEvents.StartGame)
    handleStartGame(@ConnectedSocket() socket: Socket, @MessageBody() data: GameInteractionPayloadDto): void {
        this.eventEmitter.emit(DomainEvents.StartGame, {
            gameId: data.gameId,
            playerId: data.playerId,
        });
    }

    @SubscribeMessage(SocketEvents.PlayerMove)
    handlePlayerMove(@ConnectedSocket() socket: Socket, @MessageBody() data: PlayerMovePayloadDto): void {
        this.eventEmitter.emit(DomainEvents.PlayerMove, {
            gameId: data.gameId,
            playerId: data.playerId,
            direction: data.direction,
        });
    }

    @SubscribeMessage(SocketEvents.PlayerAttack)
    handlePlayerAttack(@ConnectedSocket() socket: Socket, @MessageBody() data: PlayerAttackPayloadDto): void {
        this.eventEmitter.emit(DomainEvents.PlayerAttack, {
            gameId: data.gameId,
            playerId: data.playerId,
            direction: data.direction,
        });
    }

    @SubscribeMessage(SocketEvents.EndTurn)
    handleEndTurn(@ConnectedSocket() socket: Socket, @MessageBody() data: GameInteractionPayloadDto): void {
        this.eventEmitter.emit(DomainEvents.EndTurn, {
            gameId: data.gameId,
            playerId: data.playerId,
        });
    }

    @SubscribeMessage(SocketEvents.GiveUp)
    handleGiveUp(@ConnectedSocket() socket: Socket, @MessageBody() data: GameInteractionPayloadDto): void {
        this.eventEmitter.emit(DomainEvents.GiveUp, {
            gameId: data.gameId,
            playerId: data.playerId,
        });
    }

    @SubscribeMessage(SocketEvents.GetMoves)
    handleGetMoves(@ConnectedSocket() socket: Socket, @MessageBody() data: GetMovesPayloadDto): void {
        this.eventEmitter.emit(DomainEvents.GetMoves, {
            gameId: data.gameId,
            playerId: data.playerId,
            requesterSocketId: socket.id,
        });
    }

    @SubscribeMessage(SocketEvents.GetTileInfo)
    handleGetTileInfo(@ConnectedSocket() socket: Socket, @MessageBody() data: GetTileInfoPayloadDto): void {
        this.eventEmitter.emit(DomainEvents.GetTileInfo, {
            gameId: data.gameId,
            tileCoordinate: data.tileCoordinate,
            requesterSocketId: socket.id,
        });
    }

    @SubscribeMessage(SocketEvents.ToggleDebug)
    handleToggleDebug(@ConnectedSocket() socket: Socket, @MessageBody() data: GameInteractionPayloadDto): void {
        this.eventEmitter.emit(DomainEvents.ToggleDebug, {
            gameId: data.gameId,
            playerId: data.playerId,
        });
    }

    @SubscribeMessage(SocketEvents.SendMessage)
    handleSendMessage(@ConnectedSocket() socket: Socket, @MessageBody() data: SendMessagePayloadDto): void {
        const messageData: MessageSentPayload = {
            ...data,
            socketId: socket.id,
        };
        this.eventEmitter.emit(DomainEvents.MessageSent, messageData);
    }

    getServer(): Server {
        return this.server;
    }

    handleDisconnect(@ConnectedSocket() socket: Socket): void {
        this.eventEmitter.emit(DomainEvents.PlayerSocketDisconnected, {
            socketId: socket.id,
        });
    }
}
