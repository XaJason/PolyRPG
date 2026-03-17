import { JoinGamePayload } from '@common/interface/socket-emit-payloads.interface';
import { BasePlayerPayloadDto } from './base-player.payload.dto';

export class JoinGamePayloadDto extends BasePlayerPayloadDto implements JoinGamePayload {}
