import { PLAYER_ACTIONS_PER_TURN } from '@app/constants/game-logic.constants';
import { CoordinateDto } from '@app/model/dto/coordinate/coordinate.dto';
import { CombatSanctuaryBonusDto } from '@app/model/dto/player/combat-sanctuary-bonus.dto';
import { PlayerState } from '@common/interface/player.interface';
import { ApiProperty } from '@nestjs/swagger';
import { Expose, Type } from 'class-transformer';
import { IsBoolean, IsInt, IsOptional, Max, Min, ValidateNested } from 'class-validator';

export class PlayerStateDto implements PlayerState {
    @ApiProperty()
    @IsInt({ message: 'The remaining health must be an integer.' })
    @Min(0, { message: 'The remaining health must be greater than or equal to 0.' })
    @Expose()
    remainingHealth: number;

    @ApiProperty()
    @IsInt({ message: 'The remaining moves must be an integer.' })
    @Min(0, { message: 'The remaining moves must be greater than or equal to 0.' })
    @Expose()
    remainingMoves: number;

    @ApiProperty()
    @IsInt({ message: 'The remaining actions must be an integer.' })
    @Min(0, { message: 'The remaining actions must be greater than or equal to 0.' })
    @Max(PLAYER_ACTIONS_PER_TURN, { message: `The remaining actions cannot exceed ${PLAYER_ACTIONS_PER_TURN}.` })
    @Expose()
    remainingActions: number;

    @ApiProperty()
    @IsInt({ message: 'The number of battles won must be an integer.' })
    @Min(0, { message: 'The number of battles won must be greater than or equal to 0.' })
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
    @IsBoolean({ message: 'hasFlag must be a boolean.' })
    @Expose()
    hasFlag: boolean;

    @ApiProperty()
    @IsOptional()
    @ValidateNested()
    @Type(() => CombatSanctuaryBonusDto)
    @Expose()
    combatSanctuaryBonus?: CombatSanctuaryBonusDto;
}
