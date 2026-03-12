import { Expose } from 'class-transformer';
import { IsNotEmpty, IsUUID } from 'class-validator';
import { BaseGamePayloadDto } from './base-game.payload.dto';

export class BasePlayerPayloadDto extends BaseGamePayloadDto {
    @Expose()
    @IsUUID()
    @IsNotEmpty()
    public playerId: string;
}
