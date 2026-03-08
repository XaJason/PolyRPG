import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsNotEmpty } from 'class-validator';
import { GameMapChangeVisibilityCall } from '@common/interface/game-map.interface';
import { Expose } from 'class-transformer';

export class GameMapVisibilityDto implements GameMapChangeVisibilityCall {
    @ApiProperty()
    @IsNotEmpty()
    @IsBoolean()
    @Expose()
    public isVisible: boolean;
}
