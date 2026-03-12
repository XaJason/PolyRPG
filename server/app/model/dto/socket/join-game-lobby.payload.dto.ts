import { JoinGameLobbyPayload } from '@common/interface/socket-emit-payloads.interface';
import { BaseGamePayloadDto } from './base-game.payload.dto';

export class JoinGameLobbyPayloadDto extends BaseGamePayloadDto implements JoinGameLobbyPayload {}
