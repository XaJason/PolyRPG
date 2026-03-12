import { Expose } from 'class-transformer';
import { IsNotEmpty, IsString, IsUUID } from 'class-validator';

export class StartGamePayloadDto {
    @Expose()
    @IsString()
    @IsNotEmpty()
    @IsUUID()
    public gameId: string;
}
