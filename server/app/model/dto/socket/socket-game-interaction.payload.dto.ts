import { IsNotEmpty, IsUUID } from 'class-validator';
import { Expose } from 'class-transformer';

export class GameInteractionPayloadDto {
    @Expose()
    @IsUUID()
    @IsNotEmpty()
    gameId: string;

    @Expose()
    @IsUUID()
    @IsNotEmpty()
    playerId: string;
}
