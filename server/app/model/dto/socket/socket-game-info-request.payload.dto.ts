import { IsNotEmpty, IsString, IsUUID, Length, ValidateNested } from 'class-validator';
import { Expose, Type } from 'class-transformer';
import { GetMovesPayload, GetTileInfoPayload } from '@common/interface/socket-emit-payloads.interface';
import { CoordinateDto } from '@app/model/dto/coordinate/coordinate.dto';
import { SOCKET_ID_LENGTH } from '@common/constants';

export class GetMovesPayloadDto implements GetMovesPayload {
    @Expose()
    @IsUUID()
    @IsNotEmpty()
    gameId: string;

    @Expose()
    @IsString()
    @IsNotEmpty()
    playerId: string;

    @Expose()
    @IsString()
    @Length(SOCKET_ID_LENGTH, SOCKET_ID_LENGTH)
    @IsNotEmpty()
    socketId: string;
}

export class GetTileInfoPayloadDto implements GetTileInfoPayload {
    @Expose()
    @IsUUID()
    @IsNotEmpty()
    gameId: string;

    @Expose()
    @ValidateNested()
    @Type(() => CoordinateDto)
    tileCoordinate: CoordinateDto;

    @Expose()
    @IsString()
    @Length(SOCKET_ID_LENGTH, SOCKET_ID_LENGTH)
    @IsNotEmpty()
    socketId: string;
}
