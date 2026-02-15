import { GameInfo } from '@common/interface/game.interface';
import { ApiProperty } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import { IsArray, IsBoolean, IsInt, IsUUID, Min, ValidateBy, ValidateNested } from 'class-validator';
import { GameMapDto } from '@app/model/dto/game-map/game-map.dto';
import { PlayerDto } from '@app/model/dto/player/player.dto';

export class GameInfoDto implements GameInfo {
    @ApiProperty()
    @IsUUID(undefined, { message: "L'identifiant de jeu doit être un UUID valide." })
    @Expose()
    id: string;

    @ApiProperty()
    @IsBoolean({ message: 'Le statut de démarrage du jeu doit être un booléen.' })
    @Expose()
    isStarted: boolean;

    @ApiProperty()
    @IsArray({ message: 'Les joueurs doivent être un tableau.' })
    @ValidateNested({ each: true })
    @Type(() => PlayerDto)
    @Expose()
    players: PlayerDto[];

    @ApiProperty()
    @IsInt({ message: 'Le nombre maximum de joueurs doit être un entier.' })
    @Min(1, { message: 'Le nombre maximum de joueurs doit être au moins 1.' })
    @ValidateBy({
        name: 'maxPlayersGreaterThanMinPlayers',
        validator: {
            validate: (value: number, args) => {
                const object = args.object as GameInfo;
                return typeof value === 'number' && typeof object.minPlayers === 'number' && value >= object.minPlayers;
            },
            defaultMessage: () => `Le nombre maximum de joueurs doit être supérieur ou égal au nombre minimum de joueurs.`,
        },
    })
    @Expose()
    maxPlayers: number;

    @ApiProperty()
    @IsInt({ message: 'Le nombre minimum de joueurs doit être un entier.' })
    @Min(1, { message: 'Le nombre minimum de joueurs doit être au moins 1.' })
    @ValidateBy({
        name: 'minPlayersLessThanMaxPlayers',
        validator: {
            validate: (value: number, args) => {
                const object = args.object as GameInfo;
                return typeof value === 'number' && typeof object.maxPlayers === 'number' && value <= object.maxPlayers;
            },
            defaultMessage: () => `Le nombre minimum de joueurs doit être inférieur ou égal au nombre maximum de joueurs.`,
        },
    })
    @Expose()
    minPlayers: number;

    @ApiProperty()
    @Type(() => GameMapDto)
    @Expose()
    gameMap: GameMapDto;
}
