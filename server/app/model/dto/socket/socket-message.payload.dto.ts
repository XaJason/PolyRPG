import { IsNotEmpty, IsString, IsUUID, Length } from 'class-validator';
import { SendMessagePayload } from '@common/interface/socket-emit-payloads.interface';
import { Expose, Transform } from 'class-transformer';
import { MessageSentPayload } from '@app/model/schema/events/domain-event-payloads.interface';

const SOCKET_ID_LENGTH = 20; // https://socket.io/docs/v3/server-socket-instance/

export class SendMessagePayloadDto implements SendMessagePayload {
    @Expose()
    @IsString()
    @IsNotEmpty()
    @Transform(({ value }) => value.trim())
    message: string;

    @Expose()
    @IsUUID()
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
