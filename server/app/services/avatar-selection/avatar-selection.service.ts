import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { ErrorSchema } from '@app/model/schema/error.interface';
import { ErrorType } from '@common/enum/error-type.enum';
import { GameStoreService } from '@app/services/game/game-store.service';
import { AvatarReleasedPayload, AvatarTakenPayload, PlayerJoinedLobbyRoomPayload } from '@app/model/schema/events/domain-event-payloads.interface';

@Injectable()
export class AvatarSelectionService {
    static readonly avatarAlreadySelectedMessage = "L'avatar {avatarIndex} est déjà sélectionné";
    static readonly avatarNotSelectedMessage = "L'avatar {avatarIndex} n'est pas sélectionné";
    static readonly gameNotFoundMessage = "Le jeu spécifié n'existe pas";

    constructor(
        private readonly socketEmitService: SocketEmitService,
        private readonly gameStoreService: GameStoreService,
    ) {}

    @OnEvent(DomainEvents.PlayerJoinedLobbyRoom, { async: true })
    async handlePlayerJoinedLobbyRoom(payload: PlayerJoinedLobbyRoomPayload): Promise<void> {
        const avatarIndexes = await this.getSelectedAvatars(payload.gameId);
        this.socketEmitService.emitTakenAvatars(payload.socketId, { takenAvatars: avatarIndexes });
    }

    async getSelectedAvatars(gameId: string): Promise<number[]> {
        const game = await this.gameStoreService.getFullGame(gameId);
        return Array.from(game.selectedAvatars);
    }

    @OnEvent(DomainEvents.AvatarTaken, { async: true })
    async handleAvatarTaken(payload: AvatarTakenPayload): Promise<void> {
        await this.selectAvatar(payload.gameId, payload.avatarIndex);
    }

    async selectAvatar(gameId: string, avatarIndex: number): Promise<void> {
        const game = await this.gameStoreService.getFullGame(gameId);

        if (game.selectedAvatars.has(avatarIndex)) {
            return Promise.reject({
                type: ErrorType.Conflict,
                message: AvatarSelectionService.avatarAlreadySelectedMessage.replace('{avatarIndex}', String(avatarIndex)),
            } as ErrorSchema);
        }

        game.selectedAvatars.add(avatarIndex);

        this.socketEmitService.emitAvatarTaken(gameId, { avatarIndex });
    }

    @OnEvent(DomainEvents.AvatarReleased, { async: true })
    async handleAvatarReleased(payload: AvatarReleasedPayload): Promise<void> {
        await this.releaseAvatar(payload.gameId, payload.avatarIndex);
    }

    async releaseAvatar(gameId: string, avatarIndex: number): Promise<void> {
        const game = await this.gameStoreService.getFullGame(gameId);

        if (!game.selectedAvatars.has(avatarIndex)) {
            return Promise.reject({
                type: ErrorType.Conflict,
                message: AvatarSelectionService.avatarNotSelectedMessage.replace('{avatarIndex}', String(avatarIndex)),
            } as ErrorSchema);
        }

        game.selectedAvatars.delete(avatarIndex);

        this.socketEmitService.emitAvatarReleased(gameId, { avatarIndex });
    }
}
