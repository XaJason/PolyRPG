import { IsEnum, IsNotEmpty, IsString, IsUUID, ValidateNested } from 'class-validator';
import { Expose, Type } from 'class-transformer';
import { GetPossibleMovesPayload, GetTileInfoPayload, PlayerActionPayload } from '@common/interface/socket-emit-payloads.interface';
import { CoordinateDto } from '@app/model/dto/coordinate/coordinate.dto';
import { Direction } from '@common/enum/direction.enum';

export class GetPossibleMovesPayloadDto implements GetPossibleMovesPayload {
    @Expose()
    @IsUUID()
    @IsNotEmpty()
    gameId: string;

    @Expose()
    @IsString()
    @IsNotEmpty()
    playerId: string;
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
