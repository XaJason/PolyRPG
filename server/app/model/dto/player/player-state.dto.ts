import { PLAYER_ACTIONS_PER_TURN } from '@app/constants/game-logic.constants';
import { CoordinateDto } from '@app/model/dto/coordinate/coordinate.dto';
import { PlayerState } from '@common/interface/player.interface';
import { ApiProperty } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, Max, Min } from 'class-validator';

export class PlayerStateDto implements PlayerState {
    @ApiProperty()
    @IsInt({ message: 'La vie restante doit être un entier.' })
    @Min(0, { message: 'La vie restante doit être supérieure ou égale à 0.' })
    @Expose()
    remainingHealth: number;

    @ApiProperty()
    @IsInt({ message: 'Les mouvements restants doivent être un entier.' })
    @Min(0, { message: 'Les mouvements restants doivent être supérieurs ou égaux à 0.' })
    @Expose()
    remainingMoves: number;

    @ApiProperty()
    @IsInt({ message: 'Les actions restantes doivent être un entier.' })
    @Min(0, { message: 'Les actions restantes doivent être supérieures ou égales à 0.' })
    @Max(PLAYER_ACTIONS_PER_TURN, { message: `Les actions restantes ne peuvent pas dépasser ${PLAYER_ACTIONS_PER_TURN}.` })
    @Expose()
    remainingActions: number;

    @ApiProperty()
    @IsInt({ message: 'Le nombre de batailles gagnées doit être un entier.' })
    @Min(0, { message: 'Le nombre de batailles gagnées doit être supérieur ou égal à 0.' })
    @Expose()
    numberOfBattlesWon: number;

    @ApiProperty()
    @IsOptional()
    @Type(() => CoordinateDto)
    @Expose()
    position?: CoordinateDto;

    @ApiProperty()
    @IsOptional()
    @Type(() => CoordinateDto)
    @Expose()
    startingPoint?: CoordinateDto;

    @ApiProperty()
    @IsOptional()
    @Expose()
    hasLeftGame?: boolean;

    @ApiProperty()
    @IsBoolean({ message: 'hasFlag doit être un booléen.' })
    @Expose()
    hasFlag: boolean;

    @ApiProperty()
    @IsOptional()
    @IsBoolean({ message: 'hasCombatSanctuaryBonus doit être un booléen.' })
    @Expose()
    hasCombatSanctuaryBonus?: boolean;

    @ApiProperty()
    @IsOptional()
    @IsInt({ message: 'combatSanctuaryBonusValue doit être un entier.' })
    @Min(0, { message: 'combatSanctuaryBonusValue doit être supérieur ou égal à 0.' })
    @Expose()
    combatSanctuaryBonusValue?: number;

    @ApiProperty()
    @IsOptional()
    @IsInt({ message: 'combatSanctuaryTurnsRemaining doit être un entier.' })
    @Min(0, { message: 'combatSanctuaryTurnsRemaining doit être supérieur ou égal à 0.' })
    @Expose()
    combatSanctuaryTurnsRemaining?: number;
}
