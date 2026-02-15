import { MAX_NAME_LENGTH, MIN_USERNAME_LENGTH } from '@common/constants';
import { PlayerInfo } from '@common/interface/player.interface';
import { ApiProperty } from '@nestjs/swagger';
import { Expose, Transform, Type } from 'class-transformer';
import { IsInt, IsPositive, IsString, IsUUID, Length } from 'class-validator';
import { PlayerStatsDto } from './player-stats.dto';

export class PlayerInfoDto implements PlayerInfo {
    @ApiProperty()
    @IsUUID(undefined, { message: "L'ID du joueur doit être un UUID valide." })
    @Expose()
    id: string;

    @ApiProperty()
    @IsInt({ message: "L'index de l'avatar doit être un entier." })
    @IsPositive({ message: "L'index de l'avatar doit être un entier positif." })
    @Expose()
    avatarIndex: number;

    @ApiProperty()
    @IsString({ message: 'Le nom du joueur doit être une chaîne de caractères.' })
    @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
    @Length(MIN_USERNAME_LENGTH, MAX_NAME_LENGTH, {
        message: `Le nom du joueur doit comporter entre ${MIN_USERNAME_LENGTH} et ${MAX_NAME_LENGTH} caractères.`,
    })
    @Expose()
    name: string;

    @ApiProperty()
    @Type(() => PlayerStatsDto)
    @Expose()
    stats: PlayerStatsDto;
}
