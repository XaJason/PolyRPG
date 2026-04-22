import { TileDto } from '@app/model/dto/tile/tile.dto';
import { MAX_GAME_MAP_DESCRIPTION_LENGTH, MAX_GAME_MAP_NAME_LENGTH } from '@common/common.constants';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { GameMapCreationCall, GameMapCreationResponse } from '@common/interface/game-map.interface';
import { ApiProperty } from '@nestjs/swagger';
import { Expose, Transform, Type } from 'class-transformer';
import { IsArray, IsEnum, IsNotEmpty, IsString, Length, ValidateNested } from 'class-validator';

export class CreateGameMapDto implements GameMapCreationCall {
    @ApiProperty()
    @IsNotEmpty({ message: 'The game map name must not be empty.' })
    @IsString({ message: 'The game map name must be a string.' })
    @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
    @Length(1, MAX_GAME_MAP_NAME_LENGTH, {
        message: `The game map name must contain between 1 and ${MAX_GAME_MAP_NAME_LENGTH} characters.`,
    })
    @Expose()
    name: string;

    @ApiProperty()
    @IsNotEmpty({ message: 'The game map description must not be empty.' })
    @IsString({ message: 'The game map description must be a string.' })
    @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
    @Length(1, MAX_GAME_MAP_DESCRIPTION_LENGTH, {
        message: `The game map description must contain between 1 and ${MAX_GAME_MAP_DESCRIPTION_LENGTH} characters.`,
    })
    @Expose()
    description: string;

    @ApiProperty()
    @IsNotEmpty({ message: 'The map size must not be empty.' })
    @IsEnum(MapSize, { message: `The map size must be a value of ${Object.values(MapSize).join(', ')}.` })
    @Expose()
    mapSize: MapSize;

    @ApiProperty()
    @IsNotEmpty({ message: 'The game type must not be empty.' })
    @IsEnum(GameType, { message: `The game type must be a value of ${Object.values(GameType).join(', ')}.` })
    @Expose()
    gameType: GameType;

    @ApiProperty()
    @IsNotEmpty({ message: 'The tiles must not be empty.' })
    @IsArray({ message: 'The tiles must be an array of arrays of tile types.' })
    @ValidateNested({ each: true })
    @Type(() => TileDto)
    @Expose()
    tiles: TileDto[][];
}

export class CreateGameMapResponseDto implements GameMapCreationResponse {
    @ApiProperty()
    id: string;
}
