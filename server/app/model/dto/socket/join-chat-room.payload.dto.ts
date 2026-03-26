import { JoinChatRoomPayload } from '@common/interface/socket-emit-payloads.interface';
import { BaseGamePayloadDto } from './base/base-game.payload.dto';

export class JoinChatRoomPayloadDto extends BaseGamePayloadDto implements JoinChatRoomPayload {}
