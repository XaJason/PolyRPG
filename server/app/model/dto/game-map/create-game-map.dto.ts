import { CoordinateDto } from '@app/model/dto/coordinate/coordinate.dto';
import { Coordinate } from '@app/model/type/coordinate.type';
import { IsTileMatrix } from '@app/model/validator/is-tile-matrix.validator';
import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { TileType } from '@common/enum/tile-type.enum';
import { GameMapCreationCall, GameMapCreationResponse } from '@common/interface/game-map.interface';
import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsArray, IsEnum, IsNotEmpty, IsOptional, ValidateIf, ValidateNested } from 'class-validator';

export class CreateGameMapDto implements GameMapCreationCall {
    @ApiProperty()
    @IsNotEmpty()
    name: string;

    @ApiProperty()
    @IsNotEmpty()
    description: string;

    @ApiProperty()
    @IsNotEmpty()
    @IsEnum(MapSize)
    mapSize: MapSize;

    @ApiProperty()
    @IsNotEmpty()
    @IsEnum(GameType)
    gameType: GameType;

    @ApiProperty()
    @IsNotEmpty()
    @IsArray()
    @IsTileMatrix()
    tiles: TileType[][];

    @ApiProperty()
    @IsNotEmpty()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => CoordinateDto)
    startPoints: Coordinate[];

    @ApiProperty()
    @ValidateIf((o) => o.gameType === GameType.CTF, { groups: ['ctf', 'other'] })
    @IsNotEmpty({ message: 'flags are required when gameType is CTF', groups: ['ctf'] })
    @IsOptional({ groups: ['other'] })
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => CoordinateDto)
    flags?: Coordinate[];

    @ApiProperty()
    @IsOptional()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => CoordinateDto)
    healthSanctuaries?: Coordinate[];

    @ApiProperty()
    @IsOptional()
    @IsArray()
    @ValidateNested({ each: true })
    @Type(() => CoordinateDto)
    combatSanctuaries?: Coordinate[];
}

export class CreateGameMapResponseDto implements GameMapCreationResponse {
    @ApiProperty()
    id: string;
}
