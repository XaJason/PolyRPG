import { DomainEvents } from '@app/enum/domain-events.enum';
import { NewPlayerInfoDto } from '@app/model/dto/player/new-player-info.dto';
import { PlayerStateDto } from '@app/model/dto/player/player-state.dto';
import { PlayerStatsDto } from '@app/model/dto/player/player-stats.dto';
import { PlayerDto } from '@app/model/dto/player/player.dto';
import { ErrorSchema } from '@app/model/schema/error.interface';
import { PlayerJoinedGameRoomPayload, PlayerSocketDisconnectedPayload } from '@app/model/schema/events/domain-event-payloads.interface';
import { PlayerSocketInfo } from '@app/model/schema/player/player-socket-info.interface';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { DtoHelper } from '@app/utils/dto-helper.util';
import { PLAYER_ACTIONS_PER_TURN } from '@common/constants';
import { ErrorType } from '@common/enum/error-type.enum';
import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { randomUUID } from 'crypto';

@Injectable()
export class PlayerService {
    private readonly logger = new Logger(PlayerService.name);
    static readonly playerNameTakenMessage = 'Le nom de joueur est déjà pris dans ce jeu';
    static readonly playerAvatarTakenMessage = "L'avatar est déjà pris dans ce jeu";
    static readonly playerIdDuplicateMessage = 'Un joueur avec le même ID existe déjà dans ce jeu';
    static readonly unauthorizedRequestMessage = 'Requête non autorisée';
    static readonly onlyHostCanKickMessage = "Seul l'hôte peut expulser des joueurs";
    static readonly kickedPlayerNotFoundMessage = "Le joueur à expulser n'existe pas dans ce jeu";
    static readonly hostCannotKickSelfMessage = "L'hôte ne peut pas s'expulser lui-même";
    static readonly socketNotFoundForKickedPlayerMessage = 'Impossible de trouver le socket du joueur à expulser';
    static readonly playerKickedMessage = "Vous avez été expulsé du jeu par l'hôte";

    private static createError(type: ErrorType, message: string): ErrorSchema {
        return { type, message };
    }

    private static rejectError(type: ErrorType, message: string): Promise<never> {
        return Promise.reject(PlayerService.createError(type, message));
    }

    private static createValidationError(messages: string[]): ErrorSchema {
        return { type: ErrorType.Validation, messages };
    }

    private playerSocketIds: Map<string, PlayerSocketInfo> = new Map();
    private playerIdToSocketId: Map<string, string> = new Map();

    constructor(private readonly socketEmitService: SocketEmitService) {}

    private generatePlayerId(): string {
        return randomUUID();
    }

    async createPlayer(newPlayerInfo: NewPlayerInfoDto, isHost: boolean = false): Promise<PlayerDto> {
        newPlayerInfo = DtoHelper.toDto(NewPlayerInfoDto, newPlayerInfo);
        await DtoHelper.validateDto(newPlayerInfo);

        const playerId = this.generatePlayerId();
        const state = this.getBlankPlayerState(newPlayerInfo.stats);
        return {
            ...newPlayerInfo,
            id: playerId,
            isHost,
            state,
        };
    }

    getBlankPlayerState(playerStats: PlayerStatsDto): PlayerStateDto {
        return {
            remainingHealth: playerStats.health,
            remainingMoves: playerStats.speed,
            remainingActions: PLAYER_ACTIONS_PER_TURN,
            numberOfBattlesWon: 0,
        };
    }

    async canInsertPlayer(player: PlayerDto, list: PlayerDto[]): Promise<ErrorSchema | null> {
        player = DtoHelper.toDto(PlayerDto, player);
        await DtoHelper.validateDto(player);

        if (list.length === 0) return null;

        const messages: string[] = [];
        let hasNameCollision = false;
        let hasAvatarCollision = false;

        for (const p of list) {
            if (p.id === player.id) return PlayerService.createError(ErrorType.Internal, PlayerService.playerIdDuplicateMessage);

            if (!hasNameCollision && p.name === player.name) {
                messages.push(PlayerService.playerNameTakenMessage);
                hasNameCollision = true;
            }

            if (!hasAvatarCollision && p.avatarIndex === player.avatarIndex) {
                messages.push(PlayerService.playerAvatarTakenMessage);
                hasAvatarCollision = true;
            }

            if (hasNameCollision && hasAvatarCollision) break;
        }

        return messages.length > 0 ? PlayerService.createValidationError(messages) : null;
    }

    @OnEvent(DomainEvents.PlayerJoinedGameRoom)
    handlePlayerJoinedGameRoom(payload: PlayerJoinedGameRoomPayload): void {
        this.playerSocketIds.set(payload.socketId, { gameId: payload.gameId, playerId: payload.playerId });
        this.playerIdToSocketId.set(payload.playerId, payload.socketId);
    }

    @OnEvent(DomainEvents.PlayerSocketDisconnected)
    handlePlayerSocketDisconnected(payload: PlayerSocketDisconnectedPayload): void {
        this.removePlayerSocket(payload.socketId);
    }

    removePlayerSocket(socketId: string): void {
        const playerInfo = this.playerSocketIds.get(socketId);
        if (!playerInfo) return;

        this.playerSocketIds.delete(socketId);
        this.playerIdToSocketId.delete(playerInfo.playerId);
        this.socketEmitService.emitPlayerDisconnected(playerInfo.gameId, { playerId: playerInfo.playerId });
    }

    getPlayerAndGameFromSocketId(socketId: string): PlayerSocketInfo | null {
        return this.playerSocketIds.get(socketId) || null;
    }

    getSocketIdFromPlayerId(gameId: string, playerId: string): string | null {
        const socketId = this.playerIdToSocketId.get(playerId);
        if (!socketId) return null;

        const info = this.playerSocketIds.get(socketId);
        if (!info || info.gameId !== gameId) return null;

        return socketId;
    }

    async kickPlayer(players: PlayerDto[], requesterSocketId: string, kickedPlayerId: string): Promise<PlayerDto> {
        const requesterId = this.getPlayerAndGameFromSocketId(requesterSocketId);
        const requester = requesterId ? players.find((player) => player.id === requesterId.playerId) : null;

        if (!requester) {
            return PlayerService.rejectError(ErrorType.Forbidden, PlayerService.unauthorizedRequestMessage);
        }

        if (!requester.isHost) {
            return PlayerService.rejectError(ErrorType.Forbidden, PlayerService.onlyHostCanKickMessage);
        }

        const kickedPlayer = players.find((player) => player.id === kickedPlayerId);
        if (!kickedPlayer) {
            return PlayerService.rejectError(ErrorType.NotFound, PlayerService.kickedPlayerNotFoundMessage);
        }

        if (requester.id === kickedPlayerId) {
            return PlayerService.rejectError(ErrorType.Forbidden, PlayerService.hostCannotKickSelfMessage);
        }

        const kickedSocketId = this.getSocketIdFromPlayerId(requesterId.gameId, kickedPlayerId);
        if (!kickedSocketId) {
            return PlayerService.rejectError(ErrorType.Internal, PlayerService.socketNotFoundForKickedPlayerMessage);
        }

        const emitted = this.socketEmitService.emitClosedGameRoom(kickedSocketId, { reason: PlayerService.playerKickedMessage });
        if (!emitted) {
            this.logger.warn(`Echec de l'emission de ClosedGameRoom vers le socket ${kickedSocketId} : socket introuvable`);
        }
        this.removePlayerSocket(kickedSocketId);

        return kickedPlayer;
    }
}
