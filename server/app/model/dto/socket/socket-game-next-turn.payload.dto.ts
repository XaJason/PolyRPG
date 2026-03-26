import { Expose } from 'class-transformer';
import { IsNotEmpty, IsUUID } from 'class-validator';

export class NextCombatTurnPayloadDto {
    @Expose()
    @IsNotEmpty()
    @IsUUID()
    gameId: string;
}
