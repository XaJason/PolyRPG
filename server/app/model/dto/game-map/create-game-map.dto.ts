import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsEnum, IsNotEmpty, IsString, Length, ValidateNested } from 'class-validator';
import { MapSize } from '@common/enum/map-size.enum';
import { GameType } from '@common/enum/game-type.enum';
import { GameMapCreationCall, GameMapCreationResponse } from '@common/interface/game-map.interface';
import { Expose, Transform, Type } from 'class-transformer';
import { DESCRIPTION_MAX_LENGTH, NAME_MAX_LENGTH } from '@common/constants';
import { Tile } from '@common/interface/tile.interface';
import { TileRowDto } from '@app/model/dto/tile/tile.dto';

export class CreateGameMapDto implements GameMapCreationCall {
    @ApiProperty()
    @IsNotEmpty({ message: 'Le nom de la carte de jeu ne doit pas être vide.' })
    @IsString({ message: 'Le nom de la carte de jeu doit être une chaîne de caractères.' })
    @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
    @Length(1, NAME_MAX_LENGTH, { message: `Le nom de la carte de jeu doit contenir entre 1 et ${NAME_MAX_LENGTH} caractères.` })
    @Expose()
    name: string;

    @ApiProperty()
    @IsNotEmpty({ message: 'La description de la carte de jeu ne doit pas être vide.' })
    @IsString({ message: 'La description de la carte de jeu doit être une chaîne de caractères.' })
    @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
    @Length(1, DESCRIPTION_MAX_LENGTH, {
        message: `La description de la carte de jeu doit contenir entre 1 et ${DESCRIPTION_MAX_LENGTH} caractères.`,
    })
    @Expose()
    description: string;

    @ApiProperty()
    @IsNotEmpty({ message: 'La taille de la carte ne doit pas être vide.' })
    @IsEnum(MapSize, { message: `La taille de la carte doit être une valeur de ${Object.values(MapSize).join(', ')}.` })
    @Expose()
    mapSize: MapSize;

    @ApiProperty()
    @IsNotEmpty({ message: 'Le type de jeu ne doit pas être vide.' })
    @IsEnum(GameType, { message: `Le type de jeu doit être une valeur de ${Object.values(GameType).join(', ')}.` })
    @Expose()
    gameType: GameType;

    @ApiProperty()
    @IsNotEmpty({ message: 'Les tuiles ne doivent pas être vides.' })
    @IsArray({ message: 'Les tuiles doivent être un tableau de tableaux de types de tuiles.' })
    @ValidateNested({ each: true })
    @Type(() => TileRowDto)
    @Expose()
    tiles: Tile[][];
}

export class CreateGameMapResponseDto implements GameMapCreationResponse {
    @ApiProperty()
    id: string;
}
