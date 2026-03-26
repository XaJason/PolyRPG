import { IsEnum, IsNotEmpty, IsString, IsUUID } from 'class-validator';
import { PlayerMovePayload, PlayerAttackPayload, InitializeCombatPayload } from '@common/interface/socket-emit-payloads.interface';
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

// To be deleted
export class PlayerAttackPayloadDto implements PlayerAttackPayload {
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

export class InitializeCombatPayloadDto implements InitializeCombatPayload {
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
