import { PartialType } from '@nestjs/mapped-types';
import { CreateGameMapDto } from '@app/model/dto/game-map/create-game-map.dto';
import { ApiProperty } from '@nestjs/swagger';
import { IsMongoId, IsNotEmpty } from 'class-validator';

export class UpdateGameMapDto extends PartialType(CreateGameMapDto) {
    @ApiProperty()
    @IsNotEmpty()
    @IsMongoId()
    id: string;
}
