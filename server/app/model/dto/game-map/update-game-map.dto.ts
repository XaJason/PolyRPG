import { GameMapDto } from '@app/model/dto/game-map/game-map.dto';
import { PartialType } from '@nestjs/mapped-types';
import { ApiProperty, OmitType } from '@nestjs/swagger';
import { IsEmpty, IsMongoId, IsNotEmpty } from 'class-validator';

export class UpdateGameMapDto extends PartialType(OmitType(GameMapDto, ['mapSize', 'gameType', 'lastModified', 'isVisible'] as const)) {
    @ApiProperty()
    @IsNotEmpty()
    @IsMongoId()
    id: string;

    @ApiProperty()
    @IsNotEmpty()
    name: string;

    @ApiProperty()
    @IsNotEmpty()
    description: string;

    @IsEmpty({ message: 'mapSize cannot be modified' })
    mapSize?: unknown;

    @IsEmpty({ message: 'gameType cannot be modified' })
    gameType?: unknown;

    @IsEmpty({ message: 'isVisible cannot be modified' })
    isVisible?: unknown;

    @IsEmpty({ message: 'lastModified cannot be modified' })
    lastModified?: unknown;
}
