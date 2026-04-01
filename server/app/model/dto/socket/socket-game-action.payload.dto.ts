import { IsEnum, IsNotEmpty, IsString, IsUUID } from 'class-validator';
import { PlayerMovePayload, PlayerActionPayload } from '@common/interface/socket-emit-payloads.interface';
import { Expose } from 'class-transformer';
import { Direction } from '@common/enum/direction.enum';

export class PlayerMovePayloadDto implements PlayerMovePayload {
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
