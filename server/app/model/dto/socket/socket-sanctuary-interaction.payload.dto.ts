import { Direction } from '@common/enum/direction.enum';
import { SanctuaryInteractionMode } from '@common/enum/sanctuary-interaction-mode.enum';
import { SanctuaryInteractionPayload } from '@common/interface/socket-emit-payloads.interface';
import { Expose } from 'class-transformer';
import { IsEnum, IsIn, IsNotEmpty, IsString, IsUUID } from 'class-validator';

const SANCTUARY_INTERACTION_MODES: SanctuaryInteractionMode[] = Object.values(SanctuaryInteractionMode);

export class SanctuaryInteractionPayloadDto implements SanctuaryInteractionPayload {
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

    @Expose()
    @IsIn(SANCTUARY_INTERACTION_MODES)
    mode: SanctuaryInteractionMode;
}
