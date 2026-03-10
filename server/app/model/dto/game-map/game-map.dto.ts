import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsEmpty, IsMongoId, IsNotEmpty, IsOptional } from 'class-validator';
import { CreateGameMapDto } from '@app/model/dto/game-map/create-game-map.dto';
import { GameMap } from '@common/interface/game-map.interface';
import { Expose } from 'class-transformer';

export class GameMapDto extends CreateGameMapDto implements GameMap {
    @ApiProperty()
    @IsNotEmpty({ message: "L'identifiant de la carte de jeu ne doit pas être vide." })
    @IsMongoId({ message: "L'identifiant de la carte de jeu doit être un identifiant valide." })
    @Expose()
    public id: string;

    @ApiProperty()
    @IsNotEmpty({ message: 'La visibilité de la carte de jeu ne doit pas être vide.' })
    @IsBoolean({ message: 'La visibilité de la carte de jeu doit être un booléen.' })
    @Expose()
    public isVisible: boolean;

    /* Backend managed field */
    @IsOptional()
    @IsEmpty({ message: 'Le champ lastModified ne doit pas être fourni.' })
    @Expose()
    public lastModified?: Date;
}
