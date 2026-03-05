import { IsInt, IsNotEmpty, IsUUID, Min } from 'class-validator';
import { AvatarUpdatePayload, PlayerKickPayload } from '@common/interface/socket-emit-payloads.interface';

export class AvatarUpdatePayloadDto implements AvatarUpdatePayload {
    @IsInt()
    @Min(0)
    avatarIndex: number;

    @IsUUID()
    @IsNotEmpty()
    gameId: string;
}

export class PlayerKickPayloadDto implements PlayerKickPayload {
    @IsUUID()
    @IsNotEmpty()
    gameId: string;

    @IsUUID()
    @IsNotEmpty()
    kickedPlayerId: string;
}
