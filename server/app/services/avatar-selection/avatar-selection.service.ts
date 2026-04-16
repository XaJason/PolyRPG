import { ErrorSchema } from '@app/common/interfaces/error.interface';
import {
    AvatarReleasedPayload,
    AvatarTakenPayload,
    PlayerJoinedLobbyRoomPayload,
} from '@app/common/interfaces/events/domain-event-payloads.interface';
import { AVATAR_ALREADY_SELECTED_MESSAGE, AVATAR_NOT_SELECTED_MESSAGE } from '@app/constants/avatar-selection.errors.constants';
import { ON_EVENT_OPTIONS } from '@app/constants/event.constants';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { ErrorType } from '@common/enum/error-type.enum';
import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';

@Injectable()
export class AvatarSelectionService {
    constructor(
        private readonly socketEmitService: SocketEmitService,
        private readonly gameStoreService: GameStoreService,
    ) {}

    @OnEvent(DomainEvents.PlayerJoinedLobbyRoom, ON_EVENT_OPTIONS)
    async handlePlayerJoinedLobbyRoom(payload: PlayerJoinedLobbyRoomPayload): Promise<void> {
        const avatarIndexes = await this.getSelectedAvatars(payload.gameId);
        this.socketEmitService.emitTakenAvatars(payload.socketId, { takenAvatars: avatarIndexes });
    }

    async getSelectedAvatars(gameId: string): Promise<number[]> {
        const game = await this.gameStoreService.getFullGame(gameId);
        return Array.from(game.selectedAvatars);
    }

    @OnEvent(DomainEvents.AvatarTaken, ON_EVENT_OPTIONS)
    async handleAvatarTaken(payload: AvatarTakenPayload): Promise<void> {
        await this.selectAvatar(payload.gameId, payload.avatarIndex);
    }

    async selectAvatar(gameId: string, avatarIndex: number): Promise<void> {
        const game = await this.gameStoreService.getFullGame(gameId);

        if (game.selectedAvatars.has(avatarIndex)) {
            return Promise.reject({
                type: ErrorType.Conflict,
                message: AVATAR_ALREADY_SELECTED_MESSAGE.replace('{avatarIndex}', String(avatarIndex)),
            } as ErrorSchema);
        }

        game.selectedAvatars.add(avatarIndex);

        this.socketEmitService.emitAvatarTaken(gameId, { avatarIndex });
    }

    @OnEvent(DomainEvents.AvatarReleased, ON_EVENT_OPTIONS)
    async handleAvatarReleased(payload: AvatarReleasedPayload): Promise<void> {
        await this.releaseAvatar(payload.gameId, payload.avatarIndex);
    }

    async releaseAvatar(gameId: string, avatarIndex: number): Promise<void> {
        const game = await this.gameStoreService.getFullGame(gameId);

        if (!game.selectedAvatars.has(avatarIndex)) {
            return Promise.reject({
                type: ErrorType.Conflict,
                message: AVATAR_NOT_SELECTED_MESSAGE.replace('{avatarIndex}', String(avatarIndex)),
            } as ErrorSchema);
        }

        game.selectedAvatars.delete(avatarIndex);

        this.socketEmitService.emitAvatarReleased(gameId, { avatarIndex });
    }
}
