import { OmitType, PartialType } from '@nestjs/swagger';
import { Exclude } from 'class-transformer';
import { GameDto } from './game.dto';

export class UpdateGameDto extends PartialType(OmitType(GameDto, ['gameMap', 'maxPlayers', 'minPlayers'] as const)) {
    @Exclude()
    gameMap?: unknown;

    @Exclude()
    maxPlayers?: unknown;

    @Exclude()
    minPlayers?: unknown;
}
