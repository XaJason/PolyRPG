import { FlagTransferRequestPayload, FlagTransferResponsePayload } from '@common/interface/socket-emit-payloads.interface';
import { Expose } from 'class-transformer';
import { IsBoolean, IsNotEmpty, IsString, IsUUID } from 'class-validator';

export class FlagTransferRequestPayloadDto implements FlagTransferRequestPayload {
    @Expose()
    @IsUUID()
    @IsNotEmpty()
    gameId: string;

    @Expose()
    @IsString()
    @IsNotEmpty()
    targetPlayerName: string;
}

export class FlagTransferResponsePayloadDto implements FlagTransferResponsePayload {
    @Expose()
    @IsUUID()
    @IsNotEmpty()
    gameId: string;

    @Expose()
    @IsBoolean()
    accepted: boolean;
}
