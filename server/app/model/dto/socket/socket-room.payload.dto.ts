import { IsNotEmpty, IsOptional, IsUUID } from 'class-validator';
import { JoinChatRoomPayload, JoinGameLobbyPayload, JoinGamePayload } from '@common/interface/socket-emit-payloads.interface';
import { Expose } from 'class-transformer';

export class JoinGameLobbyPayloadDto implements JoinGameLobbyPayload {
    @Expose()
    @IsUUID()
    @IsNotEmpty()
    public gameId: string;

    @Expose()
    @IsUUID()
    @IsOptional()
    public playerId: string;
}

export class JoinGamePayloadDto implements JoinGamePayload {
    @Expose()
    @IsUUID()
    @IsNotEmpty()
    public gameId: string;

    @Expose()
    @IsUUID()
    @IsNotEmpty()
    public playerId: string;
}

export class JoinChatRoomPayloadDto implements JoinChatRoomPayload {
    @Expose()
    @IsUUID()
    @IsNotEmpty()
    public gameId: string;
}
