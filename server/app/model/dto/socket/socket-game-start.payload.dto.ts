import { Expose } from 'class-transformer';
import { IsNotEmpty, IsUUID } from 'class-validator';

export class StartGamePayloadDto {
    @Expose()
    @IsNotEmpty()
    @IsUUID()
    public gameId: string;
}
