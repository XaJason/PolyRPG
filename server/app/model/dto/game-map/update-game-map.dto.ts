import { PartialType } from '@nestjs/mapped-types';
import { GameMapDto } from '@app/model/dto/game-map/game-map.dto';
import { ApiProperty, OmitType } from '@nestjs/swagger';
import { IsEmpty, IsMongoId, IsNotEmpty } from 'class-validator';
import { Exclude, Expose } from 'class-transformer';

export class UpdateGameMapDto extends PartialType(OmitType(GameMapDto, ['mapSize', 'gameType', 'lastModified', 'isVisible'] as const)) {
    @ApiProperty()
    @IsNotEmpty({ message: "L'identifiant de la carte de jeu ne doit pas être vide." })
    @IsMongoId({ message: "L'identifiant de la carte de jeu doit être un identifiant valide." })
    @Expose()
    id: string;

    @IsEmpty({ message: 'mapSize ne peut pas être modifié' })
    @Exclude()
    mapSize?: unknown;

    @IsEmpty({ message: 'gameType ne peut pas être modifié' })
    @Exclude()
    gameType?: unknown;

    @IsEmpty({ message: 'isVisible ne peut pas être modifié' })
    @Exclude()
    isVisible?: unknown;

    @IsEmpty({ message: 'lastModified ne peut pas être modifié' })
    @Exclude()
    lastModified?: unknown;
}
