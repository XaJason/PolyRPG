import { GameMapDto } from '@app/model/dto/game-map/game-map.dto';
import { PlayerDto } from '@app/model/dto/player/player.dto';
import { GameInfo } from '@common/interface/game.interface';
import { ApiProperty } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import { IsArray, IsBoolean, IsInt, IsUUID, Min, ValidateBy, ValidateNested } from 'class-validator';

export class GameInfoDto implements GameInfo {
    @ApiProperty({ required: false, description: 'Timestamp when the game started (ms since epoch)' })
    @Expose()
    startedAtMs?: number;

    @ApiProperty({ required: false, description: 'Timestamp when the game ended (ms since epoch)' })
    @Expose()
    endedAtMs?: number;

    @ApiProperty()
    @IsUUID(undefined, { message: "The game ID must be a valid UUID." })
    @Expose()
    id: string;

    @ApiProperty()
    @IsBoolean({ message: 'The game start status must be a boolean.' })
    @Expose()
    isStarted: boolean;

    @ApiProperty()
    @IsArray({ message: 'The players must be an array.' })
    @ValidateNested({ each: true })
    @Type(() => PlayerDto)
    @Expose()
    players: PlayerDto[];

    @ApiProperty()
    @IsInt({ message: 'The maximum number of players must be an integer.' })
    @Min(1, { message: 'The maximum number of players must be at least 1.' })
    @ValidateBy({
        name: 'maxPlayersGreaterThanMinPlayers',
        validator: {
            validate: (value: number, args) => {
                const object = args.object as GameInfo;
                return typeof value === 'number' && typeof object.minPlayers === 'number' && value >= object.minPlayers;
            },
            defaultMessage: () => `The maximum number of players must be greater than or equal to the minimum number of players.`,
        },
    })
    @Expose()
    maxPlayers: number;

    @ApiProperty()
    @IsInt({ message: 'The minimum number of players must be an integer.' })
    @Min(1, { message: 'The minimum number of players must be at least 1.' })
    @Expose()
    minPlayers: number;

    @ApiProperty()
    @Type(() => GameMapDto)
    @Expose()
    gameMap: GameMapDto;
}
