import { DomainEvents } from '@app/enum/domain-events.enum';
import { SendMessagePayloadDto } from '@app/model/dto/socket/socket-message.payload.dto';
import { AvatarUpdatePayloadDto, PlayerKickPayloadDto } from '@app/model/dto/socket/socket-player.payload.dto';
import { GetMovesPayloadDto, GetTileInfoPayloadDto } from '@app/model/dto/socket/socket-game-info-request.payload.dto';
import { PlayerMovePayloadDto, PlayerAttackPayloadDto } from '@app/model/dto/socket/socket-game-action.payload.dto';
import { GameInteractionPayloadDto } from '@app/model/dto/socket/socket-game-interaction.payload.dto';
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

    private readonly socketToPlayerMap = new Map<string, string>();

    public constructor(private readonly eventEmitter: EventEmitter2) {}

    public async onModuleDestroy(): Promise<void> {
        if (!this.server) return;

        return new Promise((resolve, reject) => {
            this.server.close((err) => {
                if (err) return reject(err);
                resolve();
            });
        });
    }

    @SubscribeMessage(SocketEvents.JoinGameMapRoom)
    public handleJoinAdminRoom(@ConnectedSocket() socket: Socket): void {
        socket.join(SocketRooms.GameMapRoom);
    }

    @SubscribeMessage(SocketEvents.JoinAvailableGamesRoom)
    public handleJoinAvailableGamesRoom(@ConnectedSocket() socket: Socket): void {
        socket.join(SocketRooms.AvailableGamesRoom);
    }

    @SubscribeMessage(SocketEvents.JoinGameLobbyRoom)
    public handleJoinGameLobbyRoom(@ConnectedSocket() socket: Socket, @MessageBody() data: JoinGameLobbyPayloadDto): void {
        this.socketToPlayerMap.set(socket.id, data.playerId);
        socket.join(buildRoomName(SocketRooms.GameLobbyRoom, data.gameId));

        this.eventEmitter.emit(DomainEvents.PlayerJoinedLobbyRoom, { gameId: data.gameId, socketId: socket.id, playerId: data.playerId });
    }

    @SubscribeMessage(SocketEvents.JoinGameRoom)
    public handleJoinGameRoom(@ConnectedSocket() socket: Socket, @MessageBody() data: JoinGamePayloadDto): void {
        socket.join(buildRoomName(SocketRooms.GameRoom, data.gameId));

        this.eventEmitter.emit(DomainEvents.PlayerJoinedGameRoom, {
            gameId: data.gameId,
            playerId: data.playerId,
            socketId: socket.id,
        });
    }

    @SubscribeMessage(SocketEvents.JoinChatRoom)
    public handleJoinChatRoom(@ConnectedSocket() socket: Socket, @MessageBody() data: JoinChatRoomPayloadDto): void {
        socket.join(buildRoomName(SocketRooms.ChatRoom, data.gameId));
    }

    @SubscribeMessage(SocketEvents.AvatarTaken)
    public handleAvatarTaken(@ConnectedSocket() socket: Socket, @MessageBody() data: AvatarUpdatePayloadDto): void {
        this.eventEmitter.emit(DomainEvents.AvatarTaken, { gameId: data.gameId, avatarIndex: data.avatarIndex });
    }

    @SubscribeMessage(SocketEvents.AvatarReleased)
    public handleAvatarReleased(@ConnectedSocket() socket: Socket, @MessageBody() data: AvatarUpdatePayloadDto): void {
        this.eventEmitter.emit(DomainEvents.AvatarReleased, { gameId: data.gameId, avatarIndex: data.avatarIndex });
    }

    @SubscribeMessage(SocketEvents.PlayerKick)
    public handlePlayerKick(@ConnectedSocket() socket: Socket, @MessageBody() data: PlayerKickPayloadDto): void {
        this.eventEmitter.emit(DomainEvents.PlayerKick, {
            gameId: data.gameId,
            kickedPlayerId: data.kickedPlayerId,
            requesterSocketId: socket.id,
        });
    }

    @SubscribeMessage(SocketEvents.StartGame)
    public handleStartGame(@ConnectedSocket() socket: Socket, @MessageBody() data: GameInteractionPayloadDto): void {
        this.eventEmitter.emit(DomainEvents.StartGame, {
            gameId: data.gameId,
            playerId: data.playerId,
        } as GameInteractionPayloadDto);
    }

    @SubscribeMessage(SocketEvents.PlayerMove)
    public handlePlayerMove(@ConnectedSocket() socket: Socket, @MessageBody() data: PlayerMovePayloadDto): void {
        this.eventEmitter.emit(DomainEvents.PlayerMove, {
            gameId: data.gameId,
            playerId: data.playerId,
            direction: data.direction,
        } as PlayerMovePayloadDto);
    }

    @SubscribeMessage(SocketEvents.PlayerAttack)
    public handlePlayerAttack(@ConnectedSocket() socket: Socket, @MessageBody() data: PlayerAttackPayloadDto): void {
        this.eventEmitter.emit(DomainEvents.PlayerAttack, {
            gameId: data.gameId,
            playerId: data.playerId,
            direction: data.direction,
        } as PlayerAttackPayloadDto);
    }

    @SubscribeMessage(SocketEvents.EndTurn)
    public handleEndTurn(@ConnectedSocket() socket: Socket, @MessageBody() data: GameInteractionPayloadDto): void {
        this.eventEmitter.emit(DomainEvents.EndTurn, {
            gameId: data.gameId,
            playerId: data.playerId,
        } as GameInteractionPayloadDto);
    }

    @SubscribeMessage(SocketEvents.GiveUp)
    public handleGiveUp(@ConnectedSocket() socket: Socket, @MessageBody() data: GameInteractionPayloadDto): void {
        this.eventEmitter.emit(DomainEvents.GiveUp, {
            gameId: data.gameId,
            playerId: data.playerId,
        } as GameInteractionPayloadDto);
    }

    @SubscribeMessage(SocketEvents.GetMoves)
    public handleGetMoves(@ConnectedSocket() socket: Socket, @MessageBody() data: GetMovesPayloadDto): void {
        this.eventEmitter.emit(DomainEvents.GetMoves, {
            gameId: data.gameId,
            playerId: data.playerId,
            requesterSocketId: socket.id,
        } as GetMovesPayloadDto);
    }

    @SubscribeMessage(SocketEvents.GetTileInfo)
    public handleGetTileInfo(@ConnectedSocket() socket: Socket, @MessageBody() data: GetTileInfoPayloadDto): void {
        this.eventEmitter.emit(DomainEvents.GetTileInfo, {
            gameId: data.gameId,
            tileCoordinate: data.tileCoordinate,
            requesterSocketId: socket.id,
        } as GetTileInfoPayloadDto);
    }

    @SubscribeMessage(SocketEvents.ToggleDebug)
    public handleToggleDebug(@ConnectedSocket() socket: Socket, @MessageBody() data: GameInteractionPayloadDto): void {
        this.eventEmitter.emit(DomainEvents.ToggleDebug, {
            gameId: data.gameId,
            playerId: data.playerId,
        } as GameInteractionPayloadDto);
    }

    @SubscribeMessage(SocketEvents.SendMessage)
    public handleSendMessage(@ConnectedSocket() socket: Socket, @MessageBody() data: SendMessagePayloadDto): void {
        const playerId = this.socketToPlayerMap.get(socket.id);
        const messageData: MessageSentPayload = {
            ...data,
            socketId: socket.id,
            playerId,
        };
        this.eventEmitter.emit(DomainEvents.MessageSent, messageData);
    }

    public getServer(): Server {
        return this.server;
    }

    public handleDisconnect(@ConnectedSocket() socket: Socket): void {
        const playerId = this.socketToPlayerMap.get(socket.id);
        this.socketToPlayerMap.delete(socket.id);
        this.eventEmitter.emit(DomainEvents.PlayerSocketDisconnected, {
            socketId: socket.id,
            playerId,
        });
    }
}
