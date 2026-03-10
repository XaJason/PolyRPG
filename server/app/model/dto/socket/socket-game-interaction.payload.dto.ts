import { IsNotEmpty, IsUUID } from 'class-validator';
import { Expose } from 'class-transformer';

export class GameInteractionPayloadDto {
    @Expose()
    @IsUUID()
    @IsNotEmpty()
    public gameId: string;

    @Expose()
    @IsUUID()
    @IsNotEmpty()
    public playerId: string;
}
