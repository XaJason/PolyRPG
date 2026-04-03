import { IsEnum, IsNotEmpty, IsString, IsUUID } from 'class-validator';
import { ChoosePosturePayload } from '@common/interface/socket-emit-payloads.interface';
import { Expose } from 'class-transformer';
import { CombatPosture } from '@common/enum/combat-posture.enum';

export class ChoosePosturePayloadDto implements ChoosePosturePayload {
    @Expose()
    @IsUUID()
    @IsNotEmpty()
    gameId: string;

    @Expose()
    @IsString()
    @IsNotEmpty()
    playerId: string;

    @Expose()
    @IsEnum(CombatPosture)
    posture: CombatPosture;
}
