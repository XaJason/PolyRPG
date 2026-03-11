import { JoinGameLobbyPayload } from '@common/interface/socket-emit-payloads.interface';
import { Expose } from 'class-transformer';
import { IsOptional, IsUUID } from 'class-validator';
import { BaseGamePayloadDto } from './base-game.payload.dto';

export class JoinGameLobbyPayloadDto extends BaseGamePayloadDto implements JoinGameLobbyPayload {
    @Expose()
    @IsUUID()
    @IsOptional()
    public playerId?: string;
}
