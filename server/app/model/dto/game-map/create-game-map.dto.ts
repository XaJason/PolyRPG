import { TileDto } from '@app/model/dto/tile/tile.dto';
import { MAX_GAME_MAP_DESCRIPTION_LENGTH, MAX_GAME_MAP_NAME_LENGTH } from '@common/constants';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { GameMapCreationCall, GameMapCreationResponse } from '@common/interface/game-map.interface';
import { ApiProperty } from '@nestjs/swagger';
import { Expose, Transform, Type } from 'class-transformer';
import { IsArray, IsEnum, IsNotEmpty, IsString, Length, ValidateNested } from 'class-validator';

export class CreateGameMapDto implements GameMapCreationCall {
    @ApiProperty()
    @IsNotEmpty({ message: 'Le nom de la carte de jeu ne doit pas être vide.' })
    @IsString({ message: 'Le nom de la carte de jeu doit être une chaîne de caractères.' })
    @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
    @Length(1, MAX_GAME_MAP_NAME_LENGTH, {
        message: `Le nom de la carte de jeu doit contenir entre 1 et ${MAX_GAME_MAP_NAME_LENGTH} caractères.`,
    })
    @Expose()
    public name: string;

    @ApiProperty()
    @IsNotEmpty({ message: 'La description de la carte de jeu ne doit pas être vide.' })
    @IsString({ message: 'La description de la carte de jeu doit être une chaîne de caractères.' })
    @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
    @Length(1, MAX_GAME_MAP_DESCRIPTION_LENGTH, {
        message: `La description de la carte de jeu doit contenir entre 1 et ${MAX_GAME_MAP_DESCRIPTION_LENGTH} caractères.`,
    })
    @Expose()
    public description: string;

    @ApiProperty()
    @IsNotEmpty({ message: 'La taille de la carte ne doit pas être vide.' })
    @IsEnum(MapSize, { message: `La taille de la carte doit être une valeur de ${Object.values(MapSize).join(', ')}.` })
    @Expose()
    public mapSize: MapSize;

    @ApiProperty()
    @IsNotEmpty({ message: 'Le type de jeu ne doit pas être vide.' })
    @IsEnum(GameType, { message: `Le type de jeu doit être une valeur de ${Object.values(GameType).join(', ')}.` })
    @Expose()
    public gameType: GameType;

    @ApiProperty()
    @IsNotEmpty({ message: 'Les tuiles ne doivent pas être vides.' })
    @IsArray({ message: 'Les tuiles doivent être un tableau de tableaux de types de tuiles.' })
    @ValidateNested({ each: true })
    @Type(() => TileDto)
    @Expose()
    public tiles: TileDto[][];
}

export class CreateGameMapResponseDto implements GameMapCreationResponse {
    @ApiProperty()
    public id: string;
}
