import { MAX_PLAYER_NAME_LENGTH, MIN_PLAYER_NAME_LENGTH } from '@common/common.constants';
import { VirtualPlayerType } from '@common/enum/virtual-player-type.enum';
import { PlayerInfo } from '@common/interface/player.interface';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Expose, Transform, Type } from 'class-transformer';
import { IsBoolean, IsEnum, IsInt, IsOptional, IsString, IsUUID, Length, Min } from 'class-validator';
import { PlayerSpecsDto } from './player-specs.dto';
import { PlayerStatsDto } from './player-stats.dto';

export class PlayerInfoDto implements PlayerInfo {
    @ApiProperty()
    @IsUUID(undefined, { message: "The player ID must be a valid UUID." })
    @Expose()
    id: string;

    @ApiProperty()
    @IsInt({ message: "The avatar index must be an integer." })
    @Min(0, { message: "The avatar index must be greater than or equal to 0." })
    @Expose()
    avatarIndex: number;

    @ApiProperty()
    @IsString({ message: 'The player name must be a string.' })
    @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
    @Length(MIN_PLAYER_NAME_LENGTH, MAX_PLAYER_NAME_LENGTH, {
        message: `The player name must be between ${MIN_PLAYER_NAME_LENGTH} and ${MAX_PLAYER_NAME_LENGTH} characters.`,
    })
    @Expose()
    name: string;

    @ApiProperty()
    @Type(() => PlayerSpecsDto)
    @Expose()
    specs: PlayerSpecsDto;

    @ApiProperty()
    @Type(() => PlayerStatsDto)
    @Expose()
    stats: PlayerStatsDto;

    @ApiProperty()
    @IsBoolean({ message: 'isVirtual must be a boolean.' })
    @Expose()
    isVirtual: boolean;

    @ApiPropertyOptional({ enum: VirtualPlayerType })
    @IsOptional()
    @IsEnum(VirtualPlayerType, { message: "The virtual player type must be a valid value of the VirtualPlayerType enumeration." })
    @Expose()
    virtualPlayerType?: VirtualPlayerType;
}
