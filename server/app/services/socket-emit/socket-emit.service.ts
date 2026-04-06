import { GeneralGateway } from '@app/gateways/general/general.gateway';
import { buildRoomName } from '@app/utils/socket-room.utils';
import { SocketRooms } from '@common/enum/rooms.enum';
import { SocketEvents } from '@common/enum/socket-events.enum';
import {
    ActionResultMessagePayload,
    AvatarPayload,
    ClosedGameRoomPayload,
    CombatCountdownInfoPayload,
    CombatFinalResultsPayload,
    CombatInfoPayload,
    CombatInitializedPayload,
    CountdownInfoPayload,
    DebugInfoPayload,
    FlagDroppedPayload,
    FlagTransferRefusedPayload,
    FlagTransferRequestedPayload,
    FlagTransferredPayload,
    GameOverPayload,
    GameStartedPayload,
    GameStateChangedPayload,
    LobbyNotificationPayload,
    LogPayload,
    MovesPayload,
    PlayerAttackedPayload,
    PlayerJoinedPayload,
    PlayerLeftPayload,
    PlayerMovedPayload,
    PlayerTeleportedPayload,
    ReceiveMessagePayload,
    TakenAvatarsPayload,
    TurnStartedPayload,
    TurnStartingPayload,
} from '@common/interface/socket-emit-payloads.interface';
import { Injectable } from '@nestjs/common';

@Injectable()
export class SocketEmitService {
    constructor(private readonly generalGateway: GeneralGateway) {}

    private getServer() {
        return this.generalGateway.getServer();
    }

    removeSocketFromGameRooms(socketId: string, gameId: string): void {
        const server = this.getServer();
        server.in(socketId).socketsLeave(buildRoomName(SocketRooms.GameRoom, gameId));
        server.in(socketId).socketsLeave(buildRoomName(SocketRooms.GameLobbyRoom, gameId));
        server.in(socketId).socketsLeave(buildRoomName(SocketRooms.ChatRoom, gameId));
    }

    emitGameMapUpdate(): void {
        this.getServer().to(SocketRooms.GameMapRoom).emit(SocketEvents.GameMapUpdated);
    }

    emitAvailableGamesUpdate(): void {
        this.getServer().to(SocketRooms.AvailableGamesRoom).emit(SocketEvents.AvailableGamesUpdated);
    }

    emitUpdateGame(data: GameStateChangedPayload): void {
        const roomName = buildRoomName(SocketRooms.GameLobbyRoom, data.game.id);
        this.getServer().to(roomName).emit(SocketEvents.GameStateChanged, data);
    }

    emitLobbyNotification(gameId: string, data: LobbyNotificationPayload, excludedSocketId?: string): void {
        const roomName = buildRoomName(SocketRooms.GameLobbyRoom, gameId);
        const server = this.getServer().to(roomName);

        if (excludedSocketId) {
            server.except(excludedSocketId).emit(SocketEvents.LobbyNotification, data);
            return;
        }

        server.emit(SocketEvents.LobbyNotification, data);
    }

    emitPlayerJoined(gameId: string, data: PlayerJoinedPayload): void {
        const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.PlayerJoined, data);
    }

    emitTakenAvatars(socketId: string, data: TakenAvatarsPayload): void {
        this.getServer().to(socketId).emit(SocketEvents.TakenAvatars, data);
    }

    emitAvatarTaken(gameId: string, data: AvatarPayload): void {
        const roomName = buildRoomName(SocketRooms.GameLobbyRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.AvatarTaken, data);
    }

    emitAvatarReleased(gameId: string, data: AvatarPayload): void {
        const roomName = buildRoomName(SocketRooms.GameLobbyRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.AvatarReleased, data);
    }

    emitPlayerDisconnected(gameId: string): void {
        const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.PlayerDisconnected);
    }

    emitClosedGameRoom(socketId: string, gameId: string, data: ClosedGameRoomPayload): boolean {
        const server = this.getServer();
        this.removeSocketFromGameRooms(socketId, gameId);
        server.to(socketId).emit(SocketEvents.ClosedGameRoom, data);
        return true;
    }

    emitClosedGameRoomToLobby(gameId: string, data: ClosedGameRoomPayload): void {
        const lobbyRoom = buildRoomName(SocketRooms.GameLobbyRoom, gameId);
        const server = this.getServer();
        server.to(lobbyRoom).emit(SocketEvents.ClosedGameRoom, data);
        server.in(lobbyRoom).socketsLeave(lobbyRoom);
    }

    emitReceivedMessage(gameId: string, data: ReceiveMessagePayload, senderSocketId?: string): void {
        const roomName = buildRoomName(SocketRooms.ChatRoom, gameId);

        if (!senderSocketId) return;

        const roomChannel = this.getServer().to(roomName);
        roomChannel.except(senderSocketId).emit(SocketEvents.MessageReceived, data);
    }

    emitGameStarting(gameId: string, data: GameStartedPayload): void {
        const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.GameStarting, data);
    }

    emitGameStarted(gameId: string): void {
        const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.GameStarted);
    }

    emitPlayerMoved(gameId: string, data: PlayerMovedPayload): void {
        const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.PlayerMoved, data);
    }

    emitPlayerAttacked(gameId: string, data: PlayerAttackedPayload): void {
        const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.PlayerAttacked, data);
    }

    emitTurnStarting(gameId: string, data: TurnStartingPayload): void {
        const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.TurnStarting, data);
    }

    emitMoves(socketId: string, data: MovesPayload): void {
        this.generalGateway.getServer().to(socketId).emit(SocketEvents.Moves, data);
    }

    emitTurnStarted(gameId: string, data: TurnStartedPayload): void {
        const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.TurnStarted, data);
    }

    emitTurnEnded(gameId: string): void {
        const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.TurnEnded);
    }

    emitPlayerTeleported(gameId: string, data: PlayerTeleportedPayload): void {
        const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.PlayerTeleported, data);
    }

    emitPlayerLeft(gameId: string, data: PlayerLeftPayload): void {
        const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.PlayerLeft, data);
    }

    emitCountdownInfo(gameId: string, data: CountdownInfoPayload): void {
        const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.CountdownInfo, data);
    }

    emitDebugInfo(gameId: string, data: DebugInfoPayload): void {
        const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.DebugInfo, data);
    }

    emitGameOver(gameId: string, data: GameOverPayload): void {
        const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.GameOver, data);
    }

    emitGameCancelled(gameId: string): void {
        const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.GameCancelled);
    }

    emitLog(gameId: string, data: Omit<LogPayload, 'gameId'>, explicitSocketIds?: string[]): void {
        const server = this.getServer();
        const payload: LogPayload = { gameId, ...data };
        if (explicitSocketIds && explicitSocketIds.length > 0) {
            const [firstSocketId, ...remainingSocketIds] = explicitSocketIds;
            let emitter = server.to(firstSocketId);
            for (const socketId of remainingSocketIds) {
                emitter = emitter.to(socketId);
            }
            emitter.emit(SocketEvents.Log, payload);
        } else {
            const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
            server.to(roomName).emit(SocketEvents.Log, payload);
        }
    }

    emitCombatInitialized(gameId: string, data: CombatInitializedPayload): void {
        const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.CombatInitialized, data);
    }

    emitCombatInfo(gameId: string, data: CombatInfoPayload): void {
        const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.CombatInfo, data);
    }

    emitCombatCountdownInfo(socketIds: string[], data: CombatCountdownInfoPayload): void {
        for (const socketId of socketIds) {
            this.generalGateway.getServer().to(socketId).emit(SocketEvents.CombatCountdownInfo, data);
        }
    }

    emitCombatNextRound(gameId: string): void {
        const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.CombatNextRound);
    }

    emitCombatEnded(gameId: string): void {
        const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.CombatEnded);
    }

    emitCombatFinalResults(socketId: string, data: CombatFinalResultsPayload): void {
        this.generalGateway.getServer().to(socketId).emit(SocketEvents.CombatFinalResults, data);
    }

    emitActionResultMessage(socketId: string, data: ActionResultMessagePayload): void {
        this.generalGateway.getServer().to(socketId).emit(SocketEvents.ActionResultMessage, data);
    }

    emitFlagTransferRequested(socketId: string, data: FlagTransferRequestedPayload): void {
        this.generalGateway.getServer().to(socketId).emit(SocketEvents.FlagTransferRequested, data);
    }

    emitFlagTransferred(gameId: string, data: FlagTransferredPayload): void {
        const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.FlagTransferred, data);
    }

    emitFlagTransferRefused(socketId: string, data: FlagTransferRefusedPayload): void {
        this.generalGateway.getServer().to(socketId).emit(SocketEvents.FlagTransferRefused, data);
    }

    emitFlagDropped(gameId: string, data: FlagDroppedPayload): void {
        const roomName = buildRoomName(SocketRooms.GameRoom, gameId);
        this.getServer().to(roomName).emit(SocketEvents.FlagDropped, data);
    }
}
