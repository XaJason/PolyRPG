import { IsEnum, IsNotEmpty, IsString, IsUUID, Length, ValidateNested } from 'class-validator';
import { Expose, Type } from 'class-transformer';
import { GetPossibleMovesPayload, GetTileInfoPayload, PlayerActionPayload } from '@common/interface/socket-emit-payloads.interface';
import { CoordinateDto } from '@app/model/dto/coordinate/coordinate.dto';
import { Direction } from '@common/enum/direction.enum';

const SOCKET_ID_LENGTH = 20;

export class GetPossibleMovesPayloadDto implements GetPossibleMovesPayload {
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

export class PlayerActionPayloadDto implements PlayerActionPayload {
    @Expose()
    @IsUUID()
    @IsNotEmpty()
    gameId: string;

    @Expose()
    @IsString()
    @IsNotEmpty()
    playerId: string;

    @Expose()
    @IsEnum(Direction)
    direction: Direction;
}

// export class StartGamePayloadDto {
//     @Expose()
//     @IsUUID()
//     @IsNotEmpty()
//     gameId: string;
// }

// export class EndTurnPayloadDto {
//     @Expose()
//     @IsUUID()
//     @IsNotEmpty()
//     gameId: string;

//     @Expose()
//     @IsString()
//     @IsNotEmpty()
//     playerId: string;
// }
