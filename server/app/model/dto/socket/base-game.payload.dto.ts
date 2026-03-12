import { Expose } from 'class-transformer';
import { IsNotEmpty, IsUUID } from 'class-validator';

export class BaseGamePayloadDto {
    @Expose()
    @IsUUID()
    @IsNotEmpty()
    public gameId: string;
}
