import { UNAUTHORIZED_REQUEST_MESSAGE } from '@app/constants/error.constants';
import { ON_EVENT_OPTIONS } from '@app/constants/event.constants';
import { PLAYER_ACTIONS_PER_TURN } from '@app/constants/game-logic.constants';
import {
    HOST_CANNOT_KICK_SELF_MESSAGE,
    KICKED_PLAYER_NOT_FOUND_MESSAGE,
    ONLY_HOST_CAN_KICK_MESSAGE,
    PLAYER_AVATAR_TAKEN_MESSAGE,
    PLAYER_ID_DUPLICATE_MESSAGE,
    PLAYER_KICKED_MESSAGE,
    SOCKET_NOT_FOUND_FOR_KICKED_PLAYER_MESSAGE,
} from '@app/constants/player-errors.constants';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { NewPlayerInfoDto } from '@app/model/dto/player/new-player-info.dto';
import { PlayerSpecsDto } from '@app/model/dto/player/player-specs.dto';
import { PlayerStateDto } from '@app/model/dto/player/player-state.dto';
import { PlayerStatsDto } from '@app/model/dto/player/player-stats.dto';
import { PlayerDto } from '@app/model/dto/player/player.dto';
import { ErrorSchema } from '@app/common/interfaces/error.interface';
import { PlayerJoinedGameRoomPayload } from '@app/common/interfaces/events/domain-event-payloads.interface';
import { PlayerSocketInfo } from '@app/common/interfaces/player-socket-info.interface';
import { createPlayerError, createPlayerValidationError, rejectPlayerError } from '@app/utils/player/player-errors.utils';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { toDto, validateDto } from '@app/utils/dto-utils';
import { ErrorType } from '@common/enum/error-type.enum';
import { Player } from '@common/interface/player.interface';
import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { randomUUID } from 'crypto';

@Injectable()
export class PlayerService {
    private readonly logger = new Logger(PlayerService.name);

    private playerSocketIds: Map<string, PlayerSocketInfo> = new Map();
    private playerIdToSocketId: Map<string, string> = new Map();

    constructor(private readonly socketEmitService: SocketEmitService) {}

    private generatePlayerId(): string {
        return randomUUID();
    }

    async createPlayer(newPlayerInfo: NewPlayerInfoDto, isHost: boolean = false): Promise<PlayerDto> {
        newPlayerInfo = toDto(NewPlayerInfoDto, newPlayerInfo);
        await validateDto(newPlayerInfo);

        const playerId = this.generatePlayerId();
        const state = this.getBlankPlayerState(newPlayerInfo.specs);
        const blankStats: PlayerStatsDto = {
            numberOfTurns: 0,
            numberOfBattles: 0,
            numberOfBattlesWon: 0,
            numberOfBattlesLost: 0,
            totalHealthLost: 0,
            totalDamageDealt: 0,
            visitedTilesPercentage: 0,
        };

        return {
            ...newPlayerInfo,
            id: playerId,
            stats: blankStats,
            isHost,
            isVirtual: newPlayerInfo.isVirtual,
            state,
        } as PlayerDto;
    }

    resolveUniqueName(desiredName: string, existingPlayers: Player[]): string {
        const takenNames = new Set(existingPlayers.map((p) => p.name));

        if (!takenNames.has(desiredName)) {
            return desiredName;
        }

        let suffix = 2;
        while (takenNames.has(`${desiredName}-${suffix}`)) {
            ++suffix;
        }

        return `${desiredName}-${suffix}`;
    }

    getBlankPlayerState(playerSpecs: PlayerSpecsDto): PlayerStateDto {
        return {
            remainingHealth: playerSpecs.health,
            remainingMoves: playerSpecs.speed,
            remainingActions: PLAYER_ACTIONS_PER_TURN,
            numberOfBattlesWon: 0,
            hasFlag: false,
        };
    }

    async canInsertPlayer(player: PlayerDto, list: PlayerDto[]): Promise<ErrorSchema | null> {
        player = toDto(PlayerDto, player);
        await validateDto(player);

        if (list.length === 0) return null;

        const validationResult = this.collectInsertionValidationMessages(player, list);
        if (!Array.isArray(validationResult)) {
            return validationResult;
        }

        const messages = validationResult;
        return messages.length > 0 ? createPlayerValidationError(messages) : null;
    }

    private collectInsertionValidationMessages(player: PlayerDto, list: PlayerDto[]): ErrorSchema | string[] {
        const messages: string[] = [];

        let hasAvatarCollision = false;

        for (const p of list) {
            if (p.id === player.id) {
                return createPlayerError(ErrorType.Internal, PLAYER_ID_DUPLICATE_MESSAGE);
            }

            if (!hasAvatarCollision && p.avatarIndex === player.avatarIndex) {
                messages.push(PLAYER_AVATAR_TAKEN_MESSAGE);
                hasAvatarCollision = true;
            }

            if (hasAvatarCollision) break;
        }

        return messages;
    }

    @OnEvent(DomainEvents.PlayerJoinedGameRoom, ON_EVENT_OPTIONS)
    handlePlayerJoinedGameRoom(payload: PlayerJoinedGameRoomPayload): void {
        this.registerPlayerSocket(payload);
    }

    private registerPlayerSocket(payload: { gameId: string; playerId: string; socketId: string }): void {
        this.playerSocketIds.set(payload.socketId, { gameId: payload.gameId, playerId: payload.playerId });
        this.playerIdToSocketId.set(payload.playerId, payload.socketId);
    }

    //Removes a socket registration and emits PlayerDisconnected for the mapped player.
    //This method is used for disconnect-driven cleanup where the removal itself should notify clients.

    removePlayerSocket(socketId: string): void {
        const playerInfo = this.playerSocketIds.get(socketId);
        if (!playerInfo) return;

        this.playerSocketIds.delete(socketId);
        this.playerIdToSocketId.delete(playerInfo.playerId);
        this.socketEmitService.emitPlayerDisconnected(playerInfo.gameId);
    }

    //Removes a socket registration without emitting PlayerDisconnected.
    //This method is used when the caller is already responsible for emitting or intentionally staying silent.

    unregisterPlayerSocket(gameId: string, playerId: string): void {
        const socketId = this.getSocketIdFromPlayerId(gameId, playerId);
        if (!socketId) return;

        this.playerSocketIds.delete(socketId);
        this.playerIdToSocketId.delete(playerId);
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

    hasSocketMappingForPlayer(gameId: string, playerId: string): boolean {
        return this.getSocketIdFromPlayerId(gameId, playerId) !== null;
    }

    async kickPlayer(players: PlayerDto[], requesterSocketId: string, kickedPlayerId: string): Promise<PlayerDto> {
        const requesterId = this.getPlayerAndGameFromSocketId(requesterSocketId);
        const requester = requesterId ? players.find((player) => player.id === requesterId.playerId) : null;

        if (!requester) {
            return rejectPlayerError(ErrorType.Forbidden, UNAUTHORIZED_REQUEST_MESSAGE);
        }

        if (!requester.isHost) {
            return rejectPlayerError(ErrorType.Forbidden, ONLY_HOST_CAN_KICK_MESSAGE);
        }

        const kickedPlayer = players.find((player) => player.id === kickedPlayerId);
        if (!kickedPlayer) {
            return rejectPlayerError(ErrorType.NotFound, KICKED_PLAYER_NOT_FOUND_MESSAGE);
        }

        if (requester.id === kickedPlayerId) {
            return rejectPlayerError(ErrorType.Forbidden, HOST_CANNOT_KICK_SELF_MESSAGE);
        }

        const kickedSocketId = this.getSocketIdFromPlayerId(requesterId.gameId, kickedPlayerId);
        if (!kickedSocketId) {
            return rejectPlayerError(ErrorType.Internal, SOCKET_NOT_FOUND_FOR_KICKED_PLAYER_MESSAGE);
        }

        const emitted = this.socketEmitService.emitClosedGameRoom(kickedSocketId, requesterId.gameId, { reason: PLAYER_KICKED_MESSAGE });
        if (!emitted) {
            this.logger.warn(`Echec de l'emission de ClosedGameRoom vers le socket ${kickedSocketId} : socket introuvable`);
        }
        this.removePlayerSocket(kickedSocketId);

        return kickedPlayer;
    }
}
