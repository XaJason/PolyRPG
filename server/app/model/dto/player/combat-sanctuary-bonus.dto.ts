import { CombatSanctuaryBonus } from '@common/interface/player.interface';
import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsBoolean, IsInt, Min } from 'class-validator';

export class CombatSanctuaryBonusDto implements CombatSanctuaryBonus {
    @ApiProperty()
    @IsBoolean({ message: 'isActive must be a boolean.' })
    @Expose()
    isActive: boolean;

    @ApiProperty()
    @IsInt({ message: 'value must be an integer.' })
    @Min(0, { message: 'value must be greater than or equal to 0.' })
    @Expose()
    value: number;

    @ApiProperty()
    @IsInt({ message: 'turnsRemaining must be an integer.' })
    @Min(0, { message: 'turnsRemaining must be greater than or equal to 0.' })
    @Expose()
    turnsRemaining: number;
}
