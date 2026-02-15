import { Game } from '@common/interface/game.interface';
import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsArray, IsBoolean, IsInt, IsUUID, Min, ValidateBy, ValidateNested } from 'class-validator';
import { GameInfoDto } from '@app/model/dto/game/game-info.dto';

export class GameDto extends GameInfoDto implements Game {
    @ApiProperty()
    @IsBoolean({ message: 'Le mode de débogage doit être un booléen.' })
    @Expose()
    debugMode: boolean;

    @ApiProperty()
    @IsInt({ message: "L'index du joueur actif doit être un entier." })
    @Min(0, { message: "L'index du joueur actif doit être un entier positif." })
    @ValidateBy({
        name: 'activePlayerIndexValid',
        validator: {
            validate: (value: number, args) => {
                const object = args.object as GameDto;
                return typeof value === 'number' && Array.isArray(object.players) && value >= 0 && value < object.players.length;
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
                return Array.isArray(value) && Array.isArray(object.players) && value.length === object.players.length;
            },
            defaultMessage: () => `L'ordre des joueurs doit être un tableau de la même longueur que le nombre de joueurs dans la partie.`,
        },
    })
    @ValidateNested({ each: true })
    @IsUUID(undefined, { each: true, message: "Chaque identifiant de joueur dans l'ordre des joueurs doit être un UUID valide." })
    @Expose()
    turnOrder: string[];
}
