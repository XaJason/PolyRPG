import { GameType } from '@common/enum/game-type.enum';
import { MapSize } from '@common/enum/map-size.enum';
import { PreviewFormat } from '@common/enum/preview-format.enum';
import { GameMapInfo } from '@common/interface/game-map.interface';
import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { IsEnum, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class GameMapInfoDto implements GameMapInfo {
    @ApiProperty()
    @Expose()
    id: string;

    @ApiProperty()
    @Expose()
    name: string;

    @ApiProperty()
    @Expose()
    description: string;

    @ApiProperty()
    @Expose()
    mapSize: MapSize;

    @ApiProperty()
    @Expose()
    gameType: GameType;

    @ApiProperty()
    @Expose()
    isVisible: boolean;

    @ApiProperty({ required: false })
    @Expose()
    lastModified?: Date;

    @ApiProperty()
    @IsNotEmpty({ message: "L'URL de prévisualisation ne doit pas être vide." })
    @IsString({ message: "L'URL de prévisualisation doit être une chaîne de caractères." })
    @Expose()
    previewUrl: string;

    @ApiProperty()
    @IsNotEmpty({ message: 'La version de prévisualisation ne doit pas être vide.' })
    @IsString({ message: 'La version de prévisualisation doit être une chaîne de caractères.' })
    @Expose()
    previewVersion: string;

    @ApiProperty({ enum: PreviewFormat })
    @IsEnum(PreviewFormat, { message: `Le format de prévisualisation doit être une valeur de ${Object.values(PreviewFormat).join(', ')}.` })
    @Expose()
    previewFormat: PreviewFormat;

    @ApiProperty({ required: false })
    @IsOptional()
    @Expose()
    previewUpdatedAt?: Date;
}
