import { IsInt, IsNotEmpty, IsUUID, Min } from 'class-validator';
import { AvatarUpdatePayload, PlayerKickPayload } from '@common/interface/socket-emit-payloads.interface';
import { Expose } from 'class-transformer';

export class AvatarUpdatePayloadDto implements AvatarUpdatePayload {
    @Expose()
    @IsInt()
    @Min(0)
    public avatarIndex: number;

    @Expose()
    @IsUUID()
    @IsNotEmpty()
    public gameId: string;
}

export class PlayerKickPayloadDto implements PlayerKickPayload {
    @Expose()
    @IsUUID()
    @IsNotEmpty()
    public gameId: string;

    @Expose()
    @IsUUID()
    @IsNotEmpty()
    public kickedPlayerId: string;
}
