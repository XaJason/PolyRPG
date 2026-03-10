import { IsEnum, IsNotEmpty, IsString, IsUUID } from 'class-validator';
import { PlayerMovePayload, PlayerAttackPayload } from '@common/interface/socket-emit-payloads.interface';
import { Expose } from 'class-transformer';
import { Direction } from '@common/enum/direction.enum';

export class PlayerMovePayloadDto implements PlayerMovePayload {
    @Expose()
    @IsUUID()
    @IsNotEmpty()
    public gameId: string;

    @Expose()
    @IsString()
    @IsNotEmpty()
    public playerId: string;

    @Expose()
    @IsEnum(Direction)
    public direction: Direction;
}

export class PlayerAttackPayloadDto implements PlayerAttackPayload {
    @Expose()
    @IsUUID()
    @IsNotEmpty()
    public gameId: string;

    @Expose()
    @IsString()
    @IsNotEmpty()
    public playerId: string;

    @Expose()
    @IsEnum(Direction)
    public direction: Direction;
}
