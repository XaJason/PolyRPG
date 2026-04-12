import {
    InternalFlagTransferRequestPayload,
    InternalFlagTransferResponsePayload,
    InternalGameOverPayload,
    InternalSanctuaryInteractionPayload,
    InternalSetDebugModePayload,
    InternalTeleportPayload,
    MessageSentPayload,
} from '@app/common/interfaces/events/domain-event-payloads.interface';
import { ON_EVENT_OPTIONS } from '@app/constants/event.constants';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { SocketRooms } from '@app/enum/rooms.enum';
import { JoinChatRoomPayloadDto } from '@app/model/dto/socket/join-chat-room.payload.dto';
import { JoinGameLobbyPayloadDto } from '@app/model/dto/socket/join-game-lobby.payload.dto';
import { JoinGamePayloadDto } from '@app/model/dto/socket/join-game.payload.dto';
import { SetDebugModePayLoadDto } from '@app/model/dto/socket/socket-debug-mode.payload.dto';
import { FlagTransferRequestPayloadDto, FlagTransferResponsePayloadDto } from '@app/model/dto/socket/socket-flag-transfer.payload.dto';
import { PlayerActionPayloadDto, PlayerMovePayloadDto } from '@app/model/dto/socket/socket-game-action.payload.dto';
import { SendMessagePayloadDto } from '@app/model/dto/socket/socket-message.payload.dto';
import { AvatarUpdatePayloadDto, PlayerKickPayloadDto } from '@app/model/dto/socket/socket-player.payload.dto';
import { SanctuaryInteractionPayloadDto } from '@app/model/dto/socket/socket-sanctuary-interaction.payload.dto';
import { TeleportPayloadDto } from '@app/model/dto/socket/socket-teleport.payload.dto';
import { emitAsyncWithErrorHandling } from '@app/utils/event-emitter.utils';
import { buildRoomName } from '@app/utils/socket-room.utils';
import { SocketEvents } from '@common/enum/socket-events.enum';
import { AvatarSelection, ChoosePosturePayload, EndTurnPayload, StartGamePayload } from '@common/interface/socket-emit-payloads.interface';
import { Injectable, Logger, OnModuleDestroy, UsePipes, ValidationPipe } from '@nestjs/common';
import { EventEmitter2, OnEvent } from '@nestjs/event-emitter';
import { ConnectedSocket, MessageBody, OnGatewayDisconnect, SubscribeMessage, WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';

const corsOrigins = process.env.CORS_ORIGINS;
const gatewayCorsOrigins = corsOrigins ? corsOrigins.split(',').map((origin) => origin.trim()) : ['http://localhost:4200'];

@WebSocketGateway({
    cors: {
        origin: gatewayCorsOrigins,
    },
    namespace: '/',
    transports: ['websocket'],
})
@UsePipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }))
@Injectable()
export class GeneralGateway implements OnModuleDestroy, OnGatewayDisconnect {
    @WebSocketServer() private server: Server;

    private readonly socketToAvatarMap = new Map<string, AvatarSelection>();
    private readonly finishedGames = new Set<string>();
    private readonly logger = new Logger(GeneralGateway.name);

    constructor(private readonly eventEmitter: EventEmitter2) {}

    private matchesAvatarSelection(currentSelection: AvatarSelection | undefined, candidateSelection: AvatarUpdatePayloadDto): boolean {
        if (!currentSelection) return false;

        const sameGame = currentSelection.gameId === candidateSelection.gameId;
        const sameAvatar = currentSelection.avatarIndex === candidateSelection.avatarIndex;
        return sameGame && sameAvatar;
    }

    private emitInternalEvent<TPayload>(event: DomainEvents, payload: TPayload): void {
        emitAsyncWithErrorHandling(this.eventEmitter, this.logger, event, payload);
    }

    private isGameFinished(gameId: string): boolean {
        return this.finishedGames.has(gameId);
    }

    @OnEvent(DomainEvents.GameOver, ON_EVENT_OPTIONS)
    handleGameOverEvent(data: InternalGameOverPayload): void {
        this.finishedGames.add(data.gameId);
    }

    @OnEvent(DomainEvents.StartGame, ON_EVENT_OPTIONS)
    handleGameStartEvent(data: StartGamePayload): void {
        this.finishedGames.delete(data.gameId);
    }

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
    async handleJoinAdminRoom(@ConnectedSocket() socket: Socket): Promise<void> {
        await socket.join(SocketRooms.GameMapRoom);
    }

    @SubscribeMessage(SocketEvents.JoinAvailableGamesRoom)
    async handleJoinAvailableGamesRoom(@ConnectedSocket() socket: Socket): Promise<void> {
        await socket.join(SocketRooms.AvailableGamesRoom);
        this.emitInternalEvent(DomainEvents.PlayerJoinedAvailableGamesRoom, {});
    }

    @SubscribeMessage(SocketEvents.JoinGameLobbyRoom)
    async handleJoinGameLobbyRoom(@ConnectedSocket() socket: Socket, @MessageBody() data: JoinGameLobbyPayloadDto): Promise<void> {
        this.socketToAvatarMap.delete(socket.id);
        await socket.join(buildRoomName(SocketRooms.GameLobbyRoom, data.gameId));
        this.emitInternalEvent(DomainEvents.PlayerJoinedLobbyRoom, {
            gameId: data.gameId,
            socketId: socket.id,
        });
    }

    @SubscribeMessage(SocketEvents.JoinGameRoom)
    async handleJoinGameRoom(@ConnectedSocket() socket: Socket, @MessageBody() data: JoinGamePayloadDto): Promise<void> {
        await socket.join(buildRoomName(SocketRooms.GameRoom, data.gameId));

        this.emitInternalEvent(DomainEvents.PlayerJoinedGameRoom, {
            gameId: data.gameId,
            playerId: data.playerId,
            socketId: socket.id,
        });
    }

    @SubscribeMessage(SocketEvents.JoinChatRoom)
    async handleJoinChatRoom(@ConnectedSocket() socket: Socket, @MessageBody() data: JoinChatRoomPayloadDto): Promise<void> {
        try {
            const targetRoom = buildRoomName(SocketRooms.ChatRoom, data.gameId);

            for (const room of Array.from(socket.rooms)) {
                if (room !== targetRoom && room.startsWith(SocketRooms.ChatRoom)) {
                    await socket.leave(room);
                }
            }

            await socket.join(targetRoom);
        } catch (error) {
            this.logger.error(
                `Erreur lors de la tentative de rejoindre la salle de chat: ${error instanceof Error ? error.stack : JSON.stringify(error)}`,
            );
        }
    }

    @SubscribeMessage(SocketEvents.GameJoined)
    handleGameJoined(@ConnectedSocket() socket: Socket, @MessageBody() data: JoinGamePayloadDto): void {
        this.emitInternalEvent(DomainEvents.GameJoined, {
            gameId: data.gameId,
            playerId: data.playerId,
        });
    }

    @SubscribeMessage(SocketEvents.AvatarTaken)
    handleAvatarTaken(@ConnectedSocket() socket: Socket, @MessageBody() data: AvatarUpdatePayloadDto): void {
        const previousSelection = this.socketToAvatarMap.get(socket.id);

        if (previousSelection) return;

        this.socketToAvatarMap.set(socket.id, { gameId: data.gameId, avatarIndex: data.avatarIndex });
        this.emitInternalEvent(DomainEvents.AvatarTaken, {
            gameId: data.gameId,
            avatarIndex: data.avatarIndex,
        });
    }

    @SubscribeMessage(SocketEvents.AvatarReleased)
    handleAvatarReleased(@ConnectedSocket() socket: Socket, @MessageBody() data: AvatarUpdatePayloadDto): void {
        const selectedAvatar = this.socketToAvatarMap.get(socket.id);
        if (this.matchesAvatarSelection(selectedAvatar, data)) {
            this.socketToAvatarMap.delete(socket.id);
        }

        this.emitInternalEvent(DomainEvents.AvatarReleased, {
            gameId: data.gameId,
            avatarIndex: data.avatarIndex,
        });
    }

    @SubscribeMessage(SocketEvents.PlayerKick)
    handlePlayerKick(@ConnectedSocket() socket: Socket, @MessageBody() data: PlayerKickPayloadDto): void {
        this.emitInternalEvent(DomainEvents.PlayerKick, {
            gameId: data.gameId,
            kickedPlayerId: data.kickedPlayerId,
            requesterSocketId: socket.id,
        });
    }

    @SubscribeMessage(SocketEvents.StartGame)
    handleStartGame(@MessageBody() data: StartGamePayload): void {
        this.emitInternalEvent(DomainEvents.StartGame, {
            gameId: data.gameId,
        });
    }

    @SubscribeMessage(SocketEvents.PlayerMove)
    handlePlayerMove(@MessageBody() data: PlayerMovePayloadDto): void {
        if (this.isGameFinished(data.gameId)) return;

        this.emitInternalEvent(DomainEvents.PlayerMove, {
            gameId: data.gameId,
            playerId: data.playerId,
            direction: data.direction,
        } as PlayerMovePayloadDto);
    }

    @SubscribeMessage(SocketEvents.PlayerAttack)
    handlePlayerAttack(@MessageBody() data: PlayerActionPayloadDto): void {
        if (this.isGameFinished(data.gameId)) return;

        this.emitInternalEvent(DomainEvents.PlayerAttack, {
            gameId: data.gameId,
            playerId: data.playerId,
            direction: data.direction,
        } as PlayerActionPayloadDto);
    }

    @SubscribeMessage(SocketEvents.DoorToggle)
    handleDoorToggle(@MessageBody() data: PlayerActionPayloadDto): void {
        if (this.isGameFinished(data.gameId)) return;

        this.emitInternalEvent(DomainEvents.DoorToggle, {
            gameId: data.gameId,
            playerId: data.playerId,
            direction: data.direction,
        } as PlayerActionPayloadDto);
    }

    @SubscribeMessage(SocketEvents.SanctuaryInteract)
    handleSanctuaryInteract(@ConnectedSocket() socket: Socket, @MessageBody() data: SanctuaryInteractionPayloadDto): void {
        if (this.isGameFinished(data.gameId)) return;

        this.emitInternalEvent(DomainEvents.SanctuaryInteract, {
            gameId: data.gameId,
            playerId: data.playerId,
            direction: data.direction,
            mode: data.mode,
            socketId: socket.id,
        } as InternalSanctuaryInteractionPayload);
    }

    @SubscribeMessage(SocketEvents.FlagTransferRequest)
    handleFlagTransferRequest(@ConnectedSocket() socket: Socket, @MessageBody() data: FlagTransferRequestPayloadDto): void {
        this.emitInternalEvent(DomainEvents.FlagTransferRequest, {
            gameId: data.gameId,
            targetPlayerName: data.targetPlayerName,
            socketId: socket.id,
        } as InternalFlagTransferRequestPayload);
    }

    @SubscribeMessage(SocketEvents.FlagTransferResponse)
    handleFlagTransferResponse(@ConnectedSocket() socket: Socket, @MessageBody() data: FlagTransferResponsePayloadDto): void {
        this.emitInternalEvent(DomainEvents.FlagTransferResponse, {
            gameId: data.gameId,
            accepted: data.accepted,
            socketId: socket.id,
        } as InternalFlagTransferResponsePayload);
    }

    @SubscribeMessage(SocketEvents.EndTurn)
    handleEndTurn(@ConnectedSocket() socket: Socket, @MessageBody() data: EndTurnPayload): void {
        this.emitInternalEvent(DomainEvents.EndTurn, {
            gameId: data.gameId,
            playerId: data.playerId,
            socketId: socket.id,
        });
    }

    @SubscribeMessage(SocketEvents.Teleport)
    handleTeleport(@ConnectedSocket() socket: Socket, @MessageBody() data: TeleportPayloadDto): void {
        this.emitInternalEvent(DomainEvents.Teleport, {
            gameId: data.gameId,
            playerId: data.playerId,
            destination: data.destination,
            socketId: socket.id,
        } as InternalTeleportPayload);
    }

    @SubscribeMessage(SocketEvents.SetDebugMode)
    handleSetDebugMode(@ConnectedSocket() socket: Socket, @MessageBody() data: SetDebugModePayLoadDto): void {
        if (this.isGameFinished(data.gameId)) return;

        this.emitInternalEvent(DomainEvents.SetDebugMode, {
            gameId: data.gameId,
            debugMode: data.debugMode,
            socketId: socket.id,
        } as InternalSetDebugModePayload);
    }

    @SubscribeMessage(SocketEvents.ChoosePosture)
    handleChoosePosture(@MessageBody() data: ChoosePosturePayload): void {
        if (this.isGameFinished(data.gameId)) return;

        this.emitInternalEvent(DomainEvents.ChoosePosture, {
            gameId: data.gameId,
            playerId: data.playerId,
            posture: data.posture,
        } as ChoosePosturePayload);
    }

    @SubscribeMessage(SocketEvents.SendMessage)
    handleSendMessage(@ConnectedSocket() socket: Socket, @MessageBody() data: SendMessagePayloadDto): void {
        const messageData: MessageSentPayload = {
            ...data,
            socketId: socket.id,
        };
        this.emitInternalEvent(DomainEvents.MessageSent, messageData);
    }

    getServer(): Server {
        return this.server;
    }

    getSocketById(socketId: string): Socket | undefined {
        const socketMap = this.server?.sockets?.sockets;
        return socketMap?.get(socketId);
    }

    handleDisconnect(@ConnectedSocket() socket: Socket): void {
        const selectedAvatar = this.socketToAvatarMap.get(socket.id);
        if (selectedAvatar) {
            this.emitInternalEvent(DomainEvents.AvatarReleased, {
                gameId: selectedAvatar.gameId,
                avatarIndex: selectedAvatar.avatarIndex,
            });
            this.socketToAvatarMap.delete(socket.id);
        }

        this.emitInternalEvent(DomainEvents.PlayerSocketDisconnected, {
            socketId: socket.id,
        });
    }
}
