import { OmitType, PartialType } from '@nestjs/swagger';
import { Exclude } from 'class-transformer';
import { GameDto } from './game.dto';

export class UpdateGameDto extends PartialType(OmitType(GameDto, ['gameMap', 'maxPlayers', 'minPlayers'] as const)) {
    @Exclude()
    public gameMap?: unknown;

    @Exclude()
    public maxPlayers?: unknown;

    @Exclude()
    public minPlayers?: unknown;
}
