import { IsNotEmpty, IsUUID } from 'class-validator';
import { JoinChatRoomPayload, JoinGameLobbyPayload, JoinGamePayload } from '@common/interface/socket-emit-payloads.interface';

export class JoinGameLobbyPayloadDto implements JoinGameLobbyPayload {
    @IsUUID()
    @IsNotEmpty()
    gameId: string;
}

export class JoinGamePayloadDto implements JoinGamePayload {
    @IsUUID()
    @IsNotEmpty()
    gameId: string;

    @IsUUID()
    @IsNotEmpty()
    playerId: string;
}

export class JoinChatRoomPayloadDto implements JoinChatRoomPayload {
    @IsUUID()
    @IsNotEmpty()
    gameId: string;
}
