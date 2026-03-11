import { JoinGameLobbyPayload } from '@common/interface/socket-emit-payloads.interface';
import { BasePlayerPayloadDto } from './base-player.payload.dto';

export class JoinGameLobbyPayloadDto extends BasePlayerPayloadDto implements JoinGameLobbyPayload {}
