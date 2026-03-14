import { ON_EVENT_OPTIONS } from '@app/constants/event.constants';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { ErrorSchema } from '@app/model/schema/error.interface';
import { AvatarReleasedPayload, AvatarTakenPayload, PlayerJoinedLobbyRoomPayload } from '@app/model/schema/events/domain-event-payloads.interface';
import { AVATAR_ALREADY_SELECTED_MESSAGE, AVATAR_NOT_SELECTED_MESSAGE } from '@app/services/avatar-selection/avatar-selection.errors.constants';
import { GameStoreService } from '@app/services/game/game-store.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { ErrorType } from '@common/enum/error-type.enum';
import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';

@Injectable()
export class AvatarSelectionService {
    public constructor(
        private readonly socketEmitService: SocketEmitService,
        private readonly gameStoreService: GameStoreService,
    ) {}

    @OnEvent(DomainEvents.PlayerJoinedLobbyRoom, ON_EVENT_OPTIONS)
    public async handlePlayerJoinedLobbyRoom(payload: PlayerJoinedLobbyRoomPayload): Promise<void> {
        const avatarIndexes = await this.getSelectedAvatars(payload.gameId);
        this.socketEmitService.emitTakenAvatars(payload.socketId, { takenAvatars: avatarIndexes });
    }

    public async getSelectedAvatars(gameId: string): Promise<number[]> {
        const game = await this.gameStoreService.getFullGame(gameId);
        return Array.from(game.selectedAvatars);
    }

    @OnEvent(DomainEvents.AvatarTaken, ON_EVENT_OPTIONS)
    public async handleAvatarTaken(payload: AvatarTakenPayload): Promise<void> {
        await this.selectAvatar(payload.gameId, payload.avatarIndex);
    }

    public async selectAvatar(gameId: string, avatarIndex: number): Promise<void> {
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
    public async handleAvatarReleased(payload: AvatarReleasedPayload): Promise<void> {
        await this.releaseAvatar(payload.gameId, payload.avatarIndex);
    }

    public async releaseAvatar(gameId: string, avatarIndex: number): Promise<void> {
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
