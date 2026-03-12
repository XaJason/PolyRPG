import { CoordinateDto } from '@app/model/dto/coordinate/coordinate.dto';
import { TeleportPayload } from '@common/interface/socket-emit-payloads.interface';
import { Expose, Type } from 'class-transformer';
import { IsNotEmpty, IsUUID, ValidateNested } from 'class-validator';

export class TeleportPayloadDto implements TeleportPayload {
    @Expose()
    @IsUUID()
    @IsNotEmpty()
    public gameId: string;

    @Expose()
    @IsUUID()
    @IsNotEmpty()
    public playerId: string;

    @Expose()
    @IsNotEmpty()
    @ValidateNested()
    @Type(() => CoordinateDto)
    public destination: CoordinateDto;
}
