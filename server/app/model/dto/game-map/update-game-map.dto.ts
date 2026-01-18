import { GameMapDto } from '@app/model/dto/game-map/game-map.dto';
import { PartialType } from '@nestjs/mapped-types';
import { ApiProperty } from '@nestjs/swagger';
import { IsMongoId, IsNotEmpty } from 'class-validator';

export class UpdateGameMapDto extends PartialType(GameMapDto) {
    @ApiProperty()
    @IsNotEmpty()
    @IsMongoId()
    id: string;
}
