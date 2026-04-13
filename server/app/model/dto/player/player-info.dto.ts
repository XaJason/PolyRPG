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
    @IsUUID(undefined, { message: "L'ID du joueur doit être un UUID valide." })
    @Expose()
    id: string;

    @ApiProperty()
    @IsInt({ message: "L'index de l'avatar doit être un entier." })
    @Min(0, { message: "L'index de l'avatar doit être supérieur ou égal à 0." })
    @Expose()
    avatarIndex: number;

    @ApiProperty()
    @IsString({ message: 'Le nom du joueur doit être une chaîne de caractères.' })
    @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
    @Length(MIN_PLAYER_NAME_LENGTH, MAX_PLAYER_NAME_LENGTH, {
        message: `Le nom du joueur doit comporter entre ${MIN_PLAYER_NAME_LENGTH} et ${MAX_PLAYER_NAME_LENGTH} caractères.`,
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
    @IsBoolean({ message: 'isVirtual doit être un booléen.' })
    @Expose()
    isVirtual: boolean;

    @ApiPropertyOptional({ enum: VirtualPlayerType })
    @IsOptional()
    @IsEnum(VirtualPlayerType, { message: "Le type du joueur virtuel doit être une valeur valide de l'énumération VirtualPlayerType." })
    @Expose()
    virtualPlayerType?: VirtualPlayerType;
}
