import { IsNotEmpty, IsUUID } from 'class-validator';
import { JoinChatRoomPayload, JoinGameLobbyPayload, JoinGamePayload } from '@common/interface/socket-emit-payloads.interface';
import { Expose } from 'class-transformer';

export class JoinGameLobbyPayloadDto implements JoinGameLobbyPayload {
    @Expose()
    @IsUUID()
    @IsNotEmpty()
    gameId: string;

    @Expose()
    @IsUUID()
    @IsNotEmpty()
    playerId: string;
}

export class JoinGamePayloadDto implements JoinGamePayload {
    @Expose()
    @IsUUID()
    @IsNotEmpty()
    gameId: string;

    @Expose()
    @IsUUID()
    @IsNotEmpty()
    playerId: string;
}

export class JoinChatRoomPayloadDto implements JoinChatRoomPayload {
    @Expose()
    @IsUUID()
    @IsNotEmpty()
    gameId: string;
}
