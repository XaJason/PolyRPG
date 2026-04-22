import { GameMapDto } from '@app/model/dto/game-map/game-map.dto';
import { PartialType } from '@nestjs/mapped-types';
import { ApiProperty, OmitType } from '@nestjs/swagger';
import { Exclude, Expose } from 'class-transformer';
import { IsEmpty, IsMongoId, IsNotEmpty } from 'class-validator';

export class UpdateGameMapDto extends PartialType(OmitType(GameMapDto, ['mapSize', 'gameType', 'lastModified', 'isVisible'] as const)) {
    @ApiProperty()
    @IsNotEmpty({ message: "The game map ID must not be empty." })
    @IsMongoId({ message: "The game map ID must be a valid ID." })
    @Expose()
    id: string;

    @IsEmpty({ message: 'mapSize cannot be modified' })
    @Exclude()
    mapSize?: unknown;

    @IsEmpty({ message: 'gameType cannot be modified' })
    @Exclude()
    gameType?: unknown;

    @IsEmpty({ message: 'isVisible cannot be modified' })
    @Exclude()
    isVisible?: unknown;

    @IsEmpty({ message: 'lastModified cannot be modified' })
    @Exclude()
    lastModified?: unknown;
}
