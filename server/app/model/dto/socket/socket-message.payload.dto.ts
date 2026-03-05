import { IsNotEmpty, IsString, IsUUID } from 'class-validator';
import { SendMessagePayload } from '@common/interface/socket-emit-payloads.interface';
import { Transform } from 'class-transformer';
import { MessageSentPayload } from '@app/model/schema/events/domain-event-payloads.interface';

export class SendMessagePayloadDto implements SendMessagePayload {
    @IsString()
    @IsNotEmpty()
    @Transform(({ value }) => value.trim())
    // TODO: Adjust length constraints as needed
    message: string;

    @IsUUID()
    @IsNotEmpty()
    gameId: string;
}

export class MessageSentPayloadDto extends SendMessagePayloadDto implements MessageSentPayload {
    @IsUUID()
    @IsNotEmpty()
    socketId: string;
}
