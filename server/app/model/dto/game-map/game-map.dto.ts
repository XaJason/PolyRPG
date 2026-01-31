import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsEmpty, IsMongoId, IsNotEmpty, IsOptional } from 'class-validator';
import { CreateGameMapDto } from '@app/model/dto/game-map/create-game-map.dto';
import { GameMap } from '@common/interface/game-map.interface';
import { Exclude, Expose } from 'class-transformer';

export class GameMapDto extends CreateGameMapDto implements GameMap {
    @ApiProperty()
    @IsNotEmpty({ message: "L'identifiant de la carte de jeu ne doit pas être vide." })
    @IsMongoId({ message: "L'identifiant de la carte de jeu doit être un identifiant valide." })
    @Expose()
    id: string;

    @ApiProperty()
    @IsNotEmpty({ message: 'La visibilité de la carte de jeu ne doit pas être vide.' })
    @IsBoolean({ message: 'La visibilité de la carte de jeu doit être un booléen.' })
    @Expose()
    isVisible: boolean;

    /* Backend managed field */
    @IsOptional()
    @IsEmpty({ message: 'Le champ lastModified ne doit pas être fourni.' })
    @Expose()
    lastModified?: Date;

    @Exclude()
    @IsOptional()
    @IsEmpty({ message: 'Le champ previewImage ne doit pas être fourni.' })
    previewImage?: string;
}
