import { CreateGameMapDto } from '@app/model/dto/game-map/create-game-map.dto';
import { GameMap } from '@common/interface/game-map.interface';
import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsEmpty, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class GameMapDto extends CreateGameMapDto implements GameMap {
    @ApiProperty()
    @IsNotEmpty()
    @IsString()
    id: string;

    @ApiProperty()
    @IsNotEmpty()
    @IsBoolean()
    isVisible: boolean;

    /* Backend managed field */
    @IsOptional()
    @IsEmpty()
    lastModified?: Date;
}
