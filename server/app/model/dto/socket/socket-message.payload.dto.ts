import { SOCKET_ID_LENGTH } from '@app/constants/app.constants';
import { MessageSentPayload } from '@app/model/schema/events/domain-event-payloads.interface';
import { SocketRooms } from '@common/enum/rooms.enum';
import { SendMessagePayload } from '@common/interface/socket-emit-payloads.interface';
import { Expose, Transform } from 'class-transformer';
import { IsNotEmpty, IsString, IsUUID, Length } from 'class-validator';

export class SendMessagePayloadDto implements SendMessagePayload {
    @Expose()
    @IsString()
    @IsNotEmpty()
    @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
    message: string;

    @Expose()
    @IsString()
    @IsNotEmpty()
    @Transform(({ value }) => {
        return typeof value === 'string' ? value.replace(SocketRooms.ChatRoom, '').trim() : value;
    })
    @IsUUID()
    @Expose()
    @IsNotEmpty()
    gameId: string;
}

export class MessageSentPayloadDto extends SendMessagePayloadDto implements MessageSentPayload {
    @Expose()
    @IsString()
    @Length(SOCKET_ID_LENGTH, SOCKET_ID_LENGTH)
    @IsNotEmpty()
    socketId: string;
}
