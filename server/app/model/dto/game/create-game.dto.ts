import { ApiProperty } from '@nestjs/swagger';
import { PlayerInfoDto } from '@app/model/dto/player/player-info.dto';
import { IsMongoId, IsNotEmpty } from 'class-validator';
import { Type } from 'class-transformer';
import { CreateGameRequest } from '@common/interface/game.interface';

export class CreateGameDto implements CreateGameRequest {
    @ApiProperty({
        description: 'Information about the player creating the game',
        type: PlayerInfoDto,
    })
    @IsNotEmpty({ message: "L'hote de la partie doit être spécifié" })
    @Type(() => PlayerInfoDto)
    public playerInfo: PlayerInfoDto;

    @ApiProperty({
        description: 'ID of the game map to be used for the new game',
        type: String,
    })
    @IsNotEmpty({ message: "L'ID de la carte de jeu doit être spécifié" })
    @IsMongoId({ message: "L'ID de la carte de jeu doit être un ID valide" })
    public gameMapId: string;
}
