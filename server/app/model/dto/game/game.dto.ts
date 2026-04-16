import { GameInfoDto } from '@app/model/dto/game/game-info.dto';
import { Game, PendingFlagTransfer } from '@common/interface/game.interface';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import { IsArray, IsBoolean, IsInt, IsOptional, IsUUID, ValidateBy, ValidateNested } from 'class-validator';
import { GameStatsDto } from './game-stats.dto';

export class GameDto extends GameInfoDto implements Game {
    @ApiProperty()
    @IsBoolean({ message: 'Le mode de débogage doit être un booléen.' })
    @Expose()
    debugMode: boolean;

    @ApiProperty()
    @IsInt({ message: "L'index du joueur actif doit être un entier." })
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
            defaultMessage: () => `L'index du joueur actif doit être un entier positif inférieur au nombre de joueurs dans la partie.`,
        },
    })
    @Expose()
    currentPlayerIndex: number;

    @ApiProperty()
    @IsArray({ message: "L'ordre des joueurs doit être un tableau." })
    @ValidateBy({
        name: 'playerOrderLengthMatchesPlayers',
        validator: {
            validate: (value: string[], args) => {
                const object = args.object as GameDto;
                return Array.isArray(value) && Array.isArray(object.players) && value.every((id) => object.players.some((p) => p.id === id));
            },
            defaultMessage: () => `L'ordre des joueurs doit être un tableau de la même longueur que le nombre de joueurs dans la partie.`,
        },
    })
    @IsUUID(undefined, { each: true, message: "Chaque identifiant de joueur dans l'ordre des joueurs doit être un UUID valide." })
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
