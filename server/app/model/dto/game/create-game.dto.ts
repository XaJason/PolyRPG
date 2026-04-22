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
    @IsNotEmpty({ message: "The game host must be specified" })
    @Type(() => PlayerInfoDto)
    playerInfo: PlayerInfoDto;

    @ApiProperty({
        description: 'ID of the game map to be used for the new game',
        type: String,
    })
    @IsNotEmpty({ message: "The game map ID must be specified" })
    @IsMongoId({ message: "The game map ID must be a valid ID" })
    gameMapId: string;
}
