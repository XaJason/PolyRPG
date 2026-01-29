import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsEmpty, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { CreateGameMapDto } from '@app/model/dto/game-map/create-game-map.dto';
import { GameMap } from '@common/interface/game-map.interface';
import { Exclude, Expose } from 'class-transformer';

export class GameMapDto extends CreateGameMapDto implements GameMap {
    @ApiProperty()
    @IsNotEmpty()
    @IsString()
    @Expose()
    id: string;

    @ApiProperty()
    @IsNotEmpty()
    @IsBoolean()
    @Expose()
    isVisible: boolean;

    /* Backend managed field */
    @IsOptional()
    @IsEmpty()
    @Expose()
    lastModified?: Date;

    @Exclude()
    @IsOptional()
    @IsEmpty()
    previewImage?: string;
}
