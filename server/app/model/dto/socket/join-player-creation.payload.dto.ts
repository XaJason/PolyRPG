import { JoinPlayerCreationPayload } from '@common/interface/socket-emit-payloads.interface';
import { BaseGamePayloadDto } from './base-game.payload.dto';

export class JoinPlayerCreationPayloadDto extends BaseGamePayloadDto implements JoinPlayerCreationPayload {}
