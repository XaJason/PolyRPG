import { ApiProperty } from '@nestjs/swagger';
import { ArrayMaxSize, ArrayMinSize, IsArray, IsEnum, IsNotEmpty, IsOptional, IsString, Length, ValidateIf, ValidateNested } from 'class-validator';
import { MapSize } from '@common/enum/map-size.enum';
import { GameType } from '@common/enum/game-type.enum';
import { GameMapCreationCall, GameMapCreationResponse } from '@common/interface/game-map.interface';
import { CoordinateDto } from '@app/model/dto/coordinate/coordinate.dto';
import { Expose, Transform, Type } from 'class-transformer';
import { TileType } from '@common/enum/tile-type.enum';
import { IsTileMatrix } from '@app/model/validator/is-tile-matrix.validator';
import { DESCRIPTION_MAX_LENGTH, MAX_FLAGS_PER_MAP, NAME_MAX_LENGTH } from '@common/constants';
import { Coordinate } from '@common/interface/coordinate.interface';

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
    @IsTileMatrix({ message: 'La matrice de tuiles est invalide.' })
    @Expose()
    tiles: TileType[][];

    @ApiProperty()
    @IsNotEmpty({ message: 'Les points de départ ne doivent pas être vides.' })
    @IsArray({ message: 'Les points de départ doivent être un tableau de coordonnées.' })
    @ValidateNested({ each: true })
    @Type(() => CoordinateDto)
    @Expose()
    startPoints: Coordinate[];

    @ApiProperty()
    @ValidateIf((o) => o.gameType === GameType.Ctf, { groups: ['ctf', 'other'] })
    @IsNotEmpty({ message: 'Les drapeaux sont requis lorsque le type de jeu est Ctf', groups: ['ctf'] })
    @IsOptional({ groups: ['other'] })
    @IsArray()
    @ArrayMaxSize(MAX_FLAGS_PER_MAP, { message: `Il doit y avoir au plus ${MAX_FLAGS_PER_MAP} drapeaux.`, groups: ['ctf'] })
    @ArrayMinSize(1, { message: 'Il doit y avoir au moins un drapeau.', groups: ['ctf'] })
    @ValidateNested({ each: true })
    @Type(() => CoordinateDto)
    @Expose()
    flags?: Coordinate[];

    @ApiProperty()
    @IsOptional()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => CoordinateDto)
    @Expose()
    healthSanctuaries?: Coordinate[];

    @ApiProperty()
    @IsOptional()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => CoordinateDto)
    @Expose()
    combatSanctuaries?: Coordinate[];
}

export class CreateGameMapResponseDto implements GameMapCreationResponse {
    @ApiProperty()
    id: string;
}
