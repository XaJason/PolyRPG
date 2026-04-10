import { PLAYER_NOT_FOUND_FROM_SOCKET_MESSAGE, PLAYER_NOT_FOUND_IN_GAME_MESSAGE } from '@app/constants/chat-message.errors.constants';
import { ON_EVENT_OPTIONS } from '@app/constants/event.constants';
import { DomainEvents } from '@app/enum/domain-events.enum';
import { MessageSentPayloadDto } from '@app/model/dto/socket/socket-message.payload.dto';
import { ErrorSchema } from '@app/model/schema/error.interface';
import { MessageSentPayload } from '@app/model/schema/events/domain-event-payloads.interface';
import { GameStoreService } from '@app/services/game/store/game-store.service';
import { PlayerService } from '@app/services/player/player.service';
import { SocketEmitService } from '@app/services/socket-emit/socket-emit.service';
import { toDto, validateDto } from '@app/utils/dto-utils';
import { ErrorType } from '@common/enum/error-type.enum';
import { Injectable } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';

@Injectable()
export class ChatMessageService {
    constructor(
        private readonly socketEmitService: SocketEmitService,
        private readonly playerService: PlayerService,
        private readonly gameStoreService: GameStoreService,
    ) {}

    @OnEvent(DomainEvents.MessageSent, ON_EVENT_OPTIONS)
    async handleMessageSent(data: MessageSentPayload): Promise<void> {
        data = toDto(MessageSentPayloadDto, data);
        await validateDto(data);

        const player = this.playerService.getPlayerAndGameFromSocketId(data.socketId);
        if (!player) {
            return Promise.reject({
                type: ErrorType.Internal,
                message: PLAYER_NOT_FOUND_FROM_SOCKET_MESSAGE,
            } as ErrorSchema);
        }

        const game = await this.gameStoreService.getFullGame(player.gameId);

        const playerInfo = game.players.find((p) => p.id === player.playerId);
        if (!playerInfo) {
            return Promise.reject({
                type: ErrorType.Internal,
                message: PLAYER_NOT_FOUND_IN_GAME_MESSAGE,
            } as ErrorSchema);
        }

        this.socketEmitService.emitReceivedMessage(
            data.gameId,
            {
                message: data.message,
                senderName: playerInfo.name,
                time: new Date().toISOString(),
            },
            data.socketId, // Pass sender socket ID so other players receive the message
        );
    }
}
