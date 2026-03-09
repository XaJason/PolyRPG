import { GameMapDto } from '@app/model/dto/game-map/game-map.dto';
import { PartialType } from '@nestjs/mapped-types';
import { ApiProperty, OmitType } from '@nestjs/swagger';
import { Exclude, Expose } from 'class-transformer';
import { IsEmpty, IsMongoId, IsNotEmpty } from 'class-validator';

export class UpdateGameMapDto extends PartialType(OmitType(GameMapDto, ['mapSize', 'gameType', 'lastModified', 'isVisible'] as const)) {
    @ApiProperty()
    @IsNotEmpty({ message: "L'identifiant de la carte de jeu ne doit pas être vide." })
    @IsMongoId({ message: "L'identifiant de la carte de jeu doit être un identifiant valide." })
    @Expose()
    public id: string;

    @IsEmpty({ message: 'mapSize ne peut pas être modifié' })
    @Exclude()
    public mapSize?: unknown;

    @IsEmpty({ message: 'gameType ne peut pas être modifié' })
    @Exclude()
    public gameType?: unknown;

    @IsEmpty({ message: 'isVisible ne peut pas être modifié' })
    @Exclude()
    public isVisible?: unknown;

    @IsEmpty({ message: 'lastModified ne peut pas être modifié' })
    @Exclude()
    public lastModified?: unknown;
}
