import { PlayerState } from '@common/interface/player.interface';
import { ApiProperty } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import { IsInt, IsOptional, IsPositive, Max } from 'class-validator';
import { CoordinateDto } from '@app/model/dto/coordinate/coordinate.dto';
import { PLAYER_ACTIONS_PER_TURN } from '@common/constants';

export class PlayerStateDto implements PlayerState {
    @ApiProperty()
    @IsInt({ message: 'La vie restante doit être un entier.' })
    @IsPositive({ message: 'La vie restante doit être un entier positif.' })
    @Expose()
    remainingHealth: number;

    @ApiProperty()
    @IsInt({ message: 'Les mouvements restants doivent être un entier.' })
    @IsPositive({ message: 'Les mouvements restants doivent être un entier positif.' })
    @Expose()
    remainingMoves: number;

    @ApiProperty()
    @IsInt({ message: 'Les actions restantes doivent être un entier.' })
    @IsPositive({ message: 'Les actions restantes doivent être un entier positif.' })
    @Max(PLAYER_ACTIONS_PER_TURN, { message: `Les actions restantes ne peuvent pas dépasser ${PLAYER_ACTIONS_PER_TURN}.` })
    @Expose()
    remainingActions: number;

    @ApiProperty()
    @IsInt({ message: 'Le nombre de batailles gagnées doit être un entier.' })
    @IsPositive({ message: 'Le nombre de batailles gagnées doit être un entier positif.' })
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
}
