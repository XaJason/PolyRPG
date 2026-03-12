import { IsUUID, IsNotEmpty, IsBoolean } from 'class-validator';
import { SetDebugModePayload } from '@common/interface/socket-emit-payloads.interface';
import { Expose } from 'class-transformer';

export class SetDebugModePayLoadDto implements SetDebugModePayload {
    @Expose()
    @IsUUID()
    @IsNotEmpty()
    public gameId: string;

    @Expose()
    @IsBoolean()
    @IsNotEmpty()
    public debugMode: boolean;
}
