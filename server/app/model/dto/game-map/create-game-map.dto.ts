import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { GameMapCreationCall, GameMapCreationResponse } from '@common/interface/game-map.interface';
import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsNotEmpty } from 'class-validator';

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
