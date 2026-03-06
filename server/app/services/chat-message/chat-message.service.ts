import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { PlayerService } from '@app/services/player/player.service';
import { ErrorSchema } from '@app/model/schema/error.interface';
import { ErrorType } from '@common/enum/error-type.enum';
import { MessageSentPayload } from '@app/model/schema/events/domain-event-payloads.interface';
import { GameStoreService } from '@app/services/game/game-store.service';
import { DtoHelper } from '@app/utils/dto-helper.util';
import { MessageSentPayloadDto } from '@app/model/dto/socket/socket-message.payload.dto';

@Injectable()
export class ChatMessageService {
    static readonly playerNotFoundFromSocketMessage = 'Impossible de trouver le joueur à partir du socket';
    static readonly playerNotFoundInGameMessage = 'Impossible de trouver le joueur dans le jeu';
    static readonly gameNotFoundMessage = "Le jeu spécifié n'existe pas";

    constructor(
        private readonly socketEmitService: SocketEmitService,
        private readonly playerService: PlayerService,
        private readonly gameStoreService: GameStoreService,
    ) {}

    @OnEvent(DomainEvents.MessageSent, { async: true })
    async handleMessageSent(data: MessageSentPayload): Promise<void> {
        data = DtoHelper.toDto(MessageSentPayloadDto, data);
        await DtoHelper.validateDto(data);

        const player = this.playerService.getPlayerAndGameFromSocketId(data.socketId);
        if (!player) {
            return Promise.reject({
                type: ErrorType.Internal,
                message: ChatMessageService.playerNotFoundFromSocketMessage,
            } as ErrorSchema);
        }

        const game = await this.gameStoreService.getFullGame(player.gameId);

        const playerInfo = game.players.find((p) => p.id === player.playerId);
        if (!playerInfo) {
            return Promise.reject({
                type: ErrorType.Internal,
                message: ChatMessageService.playerNotFoundInGameMessage,
            } as ErrorSchema);
        }

        this.socketEmitService.emitReceivedMessage(data.gameId, {
            message: data.message,
            senderName: playerInfo.name,
            time: new Date().toISOString(),
        });
    }
}
