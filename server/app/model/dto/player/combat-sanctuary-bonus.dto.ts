import { CombatSanctuaryBonus } from '@common/interface/player.interface';
import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsBoolean, IsInt, Min } from 'class-validator';

export class CombatSanctuaryBonusDto implements CombatSanctuaryBonus {
    @ApiProperty()
    @IsBoolean({ message: 'isActive doit être un booléen.' })
    @Expose()
    isActive: boolean;

    @ApiProperty()
    @IsInt({ message: 'value doit être un entier.' })
    @Min(0, { message: 'value doit être supérieur ou égal à 0.' })
    @Expose()
    value: number;

    @ApiProperty()
    @IsInt({ message: 'turnsRemaining doit être un entier.' })
    @Min(0, { message: 'turnsRemaining doit être supérieur ou égal à 0.' })
    @Expose()
    turnsRemaining: number;
}
