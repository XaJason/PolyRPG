import { ApiProperty } from '@nestjs/swagger';
import { IsArray, IsEnum, IsNotEmpty, IsOptional, ValidateIf, ValidateNested } from 'class-validator';
import { MapSize } from '@common/enum/map-size.enum';
import { GameType } from '@common/enum/game-type.enum';
import { GameMapCreationCall, GameMapCreationResponse } from '@common/interface/game-map.interface';
import { Coordinate } from '@app/model/type/coordinate.type';
import { CoordinateDto } from '@app/model/dto/coordinate/coordinate.dto';
import { Expose, Type } from 'class-transformer';
import { TileType } from '@common/enum/tile-type.enum';
import { IsTileMatrix } from '@app/model/validator/is-tile-matrix.validator';

export class CreateGameMapDto implements GameMapCreationCall {
    @ApiProperty()
    @IsNotEmpty()
    @Expose()
    name: string;

    @ApiProperty()
    @IsNotEmpty()
    @Expose()
    description: string;

    @ApiProperty()
    @IsNotEmpty()
    @IsEnum(MapSize)
    @Expose()
    mapSize: MapSize;

    @ApiProperty()
    @IsNotEmpty()
    @IsEnum(GameType)
    @Expose()
    gameType: GameType;

    @ApiProperty()
    @IsNotEmpty()
    @IsArray()
    @IsTileMatrix()
    @Expose()
    tiles: TileType[][];

    @ApiProperty()
    @IsNotEmpty()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => CoordinateDto)
    @Expose()
    startPoints: Coordinate[];

    @ApiProperty()
    @ValidateIf((o) => o.gameType === GameType.CTF, { groups: ['ctf', 'other'] })
    @IsNotEmpty({ message: 'flags are required when gameType is CTF', groups: ['ctf'] })
    @IsOptional({ groups: ['other'] })
    @IsArray()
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
