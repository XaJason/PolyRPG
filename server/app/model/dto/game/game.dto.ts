import { GameInfoDto } from '@app/model/dto/game/game-info.dto';
import { Game, PendingFlagTransfer } from '@common/interface/game.interface';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import { IsArray, IsBoolean, IsInt, IsOptional, IsUUID, ValidateBy, ValidateNested } from 'class-validator';
import { GameStatsDto } from './game-stats.dto';

export class GameDto extends GameInfoDto implements Game {
    @ApiProperty()
    @IsBoolean({ message: 'The debug mode must be a boolean.' })
    @Expose()
    debugMode: boolean;

    @ApiProperty()
    @IsInt({ message: "The active player index must be an integer." })
    @ValidateBy({
        name: 'activePlayerIndexValid',
        validator: {
            validate: (value: number, args) => {
                const object = args.object as GameDto;
                const isNumber = typeof value === 'number';
                const hasTurnOrder = Array.isArray(object.turnOrder);
                const isIndexInBounds = hasTurnOrder && value >= 0 && value < object.turnOrder.length;

                return isNumber && isIndexInBounds;
            },
            defaultMessage: () => `The active player index must be a positive integer less than the number of players in the game.`,
        },
    })
    @Expose()
    currentPlayerIndex: number;

    @ApiProperty()
    @IsArray({ message: "The player order must be an array." })
    @ValidateBy({
        name: 'playerOrderLengthMatchesPlayers',
        validator: {
            validate: (value: string[], args) => {
                const object = args.object as GameDto;
                return Array.isArray(value) && Array.isArray(object.players) && value.every((id) => object.players.some((p) => p.id === id));
            },
            defaultMessage: () => `The player order must be an array of the same length as the number of players in the game.`,
        },
    })
    @IsUUID(undefined, { each: true, message: "Each player ID in the player order must be a valid UUID." })
    @Expose()
    turnOrder: string[];

    @ApiProperty()
    @ValidateNested()
    @Type(() => GameStatsDto)
    @Expose()
    stats: GameStatsDto;

    @ApiPropertyOptional()
    @IsOptional()
    @Expose()
    pendingFlagTransfer?: PendingFlagTransfer | null;
}
